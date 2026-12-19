import time
import json
from typing import List, Dict, Any, Tuple, AsyncGenerator
from sqlalchemy.orm import Session
from loguru import logger
from uuid import UUID

from app.models.models import Conversation, Message
from app.repositories.chat_repository import conversation_repository, message_repository
from app.services.ai_engine.embeddings import get_embedding_provider
from app.services.ai_engine.vectorstore import vector_store
from app.services.ai_engine.llm import get_llm_provider
from app.services.ai_engine.prompting import PromptBuilder
from app.services.ai_engine.memory import ConversationMemory
from app.services.ai_engine.moderation import SafetyModerator
from app.services.ai_engine.citations import CitationGenerator
from app.schemas.chat import AISettings


class RAGEngine:
    def __init__(self):
        self.embedding_provider = get_embedding_provider()
        self.llm_provider = get_llm_provider()
        self.memory = ConversationMemory()

    def check_and_crawl_url_in_question(
        self,
        db: Session,
        org_id: UUID,
        workspace_id: UUID,
        question: str
    ) -> str:
        import re
        from urllib.parse import urlparse, urljoin
        import httpx
        from app.services.crawler.cleaner import ContentCleaner
        from app.services.crawler.extractor import ContentExtractor
        from app.models.models import KnowledgeArticle, CrawledPage, KnowledgeCategory
        from app.services.chunking_service import ChunkingEngine
        from app.services.ai_engine.vectorstore import vector_store
        from app.services.ai_engine.embeddings import get_embedding_provider
        import uuid
        from app.services.crawler.deduplicator import Deduplicator

        # Find any url in the question
        url_match = re.search(r'(https?://[^\s]+)', question)
        if not url_match:
            return None

        raw_url = url_match.group(1).rstrip(",.?!;\"'")
        # Validate URL
        try:
            parsed = urlparse(raw_url)
            if parsed.scheme not in ["http", "https"] or not parsed.netloc:
                return None
        except Exception:
            return None

        # Build list of URLs to crawl
        base_domain = parsed.netloc
        base_scheme = parsed.scheme
        root_url = f"{base_scheme}://{base_domain}/"

        # Generate candidates: pasted URL, root, about, contact
        candidates = [
            raw_url,
            root_url,
            urljoin(root_url, "/about"),
            urljoin(root_url, "/about-us"),
            urljoin(root_url, "/contact"),
            urljoin(root_url, "/contact-us"),
            urljoin(root_url, "/services"),
            urljoin(root_url, "/products")
        ]

        # De-duplicate candidates while preserving order (crawling pasted page first)
        seen_candidates = set()
        unique_candidates = []
        for c in candidates:
            c_norm = c.rstrip("/")
            if c_norm not in seen_candidates:
                seen_candidates.add(c_norm)
                unique_candidates.append(c)

        # Let's perform a fast concurrent crawl of these URLs
        headers = {"User-Agent": "EnterpriseBot/1.0"}
        crawled_pages_data = []

        with httpx.Client(timeout=8.0, follow_redirects=True) as client:
            # First, fetch the pasted URL to discover internal links if any
            try:
                resp = client.get(raw_url, headers=headers)
                if resp.status_code == 200 and "text/html" in resp.headers.get("content-type", ""):
                    html = resp.text
                    meta = ContentExtractor.extract(html, raw_url)
                    # Extract any links on the page belonging to the same domain
                    internal_links = []
                    for link in meta.get("links", []):
                        try:
                            l_parsed = urlparse(link)
                            if l_parsed.netloc == base_domain:
                                internal_links.append(link)
                        except Exception:
                            pass
                    
                    # Add discovered links to candidates
                    for il in internal_links[:6]:  # take up to 6 internal links
                        il_norm = il.rstrip("/")
                        if il_norm not in seen_candidates:
                            seen_candidates.add(il_norm)
                            unique_candidates.append(il)
            except Exception as e:
                logger.warning(f"Error pre-fetching pasted URL {raw_url}: {e}")

            # Now crawl all candidate URLs
            for url in unique_candidates[:12]:  # cap at 12 unique pages total
                url_norm = url.rstrip("/")
                
                # Check if this URL was already crawled for this organization
                existing = db.query(CrawledPage).join(
                    KnowledgeArticle, CrawledPage.article_id == KnowledgeArticle.id
                ).filter(
                    KnowledgeArticle.organization_id == org_id,
                    CrawledPage.url == url
                ).first()
                if existing:
                    continue

                try:
                    logger.info(f"Auto-crawling target candidate URL: {url}")
                    resp = client.get(url, headers=headers)
                    if resp.status_code != 200:
                        continue
                    content_type = resp.headers.get("content-type", "")
                    if "text/html" not in content_type:
                        continue

                    html = resp.text
                    meta = ContentExtractor.extract(html, url)
                    
                    # Extract emails using regex from html and text
                    emails = re.findall(r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', html)
                    # Also find mailto link tags
                    from bs4 import BeautifulSoup
                    soup = BeautifulSoup(html, "lxml")
                    for a in soup.find_all("a", href=True):
                        href = a.get("href")
                        if href.startswith("mailto:"):
                            email = href.replace("mailto:", "").split("?")[0].strip()
                            if email:
                                emails.append(email)
                    emails = list(set(emails))

                    # Clean text (preserving headers, footers, buttons etc.)
                    text = ContentCleaner.clean(html)
                    
                    if not text.strip() or len(text) < 20:
                        continue

                    # Append emails and links found at the bottom of page text so vector search finds them easily!
                    contact_lines = []
                    if emails:
                        contact_lines.append(f"Emails found on this page: {', '.join(emails)}")
                    
                    # Add all links on the page as part of the text so the LLM can output relevant links/navigation
                    page_links = [a.get("href") for a in soup.find_all("a", href=True) if a.get("href")]
                    # Normalize links
                    resolved_links = []
                    for pl in page_links:
                        if pl.startswith("mailto:") or pl.startswith("tel:") or pl.startswith("#") or pl.startswith("javascript:"):
                            continue
                        resolved_links.append(urljoin(url, pl))
                    resolved_links = list(set(resolved_links))
                    if resolved_links:
                        contact_lines.append(f"Links found on this page: {', '.join(resolved_links[:20])}")

                    if contact_lines:
                        text = text + "\n\n--- EXTRACTED PAGE METADATA ---\n" + "\n".join(contact_lines)

                    title = meta.get("title") or parsed.netloc
                    checksum = Deduplicator.compute_checksum(text)

                    crawled_pages_data.append({
                        "url": url,
                        "title": title,
                        "content": text,
                        "checksum": checksum
                    })
                except Exception as ex:
                    logger.error(f"Error crawling candidate {url}: {ex}")

        # If we crawled any new pages, save and index them
        if crawled_pages_data:
            # Ensure Category exists
            category = db.query(KnowledgeCategory).filter(
                KnowledgeCategory.organization_id == org_id,
                KnowledgeCategory.name == "Chat Crawled Pages"
            ).first()
            if not category:
                category = KnowledgeCategory(
                    organization_id=org_id,
                    name="Chat Crawled Pages",
                    description="Pages automatically crawled from links pasted directly in chat."
                )
                db.add(category)
                db.commit()
                db.refresh(category)

            chunker = ChunkingEngine(chunk_size=500, overlap=50)
            embedding_provider = get_embedding_provider()

            for page in crawled_pages_data:
                # Create KnowledgeArticle
                article = KnowledgeArticle(
                    organization_id=org_id,
                    workspace_id=workspace_id,
                    category_id=category.id,
                    title=page["title"],
                    content=page["content"],
                    source="import",
                    status="published"
                )
                db.add(article)
                db.commit()
                db.refresh(article)

                # Store mapping in crawled_pages
                crawled_page = CrawledPage(
                    url=page["url"],
                    checksum=page["checksum"],
                    article_id=article.id,
                    status="success",
                    word_count=len(page["content"].split())
                )
                db.add(crawled_page)
                db.commit()

                # Chunk and embed
                chunks = chunker.chunk(page["content"], strategy="paragraph")
                stored_chunks_dicts = []
                for idx, chunk in enumerate(chunks):
                    stored_chunks_dicts.append({
                        "id": str(uuid.uuid4()),
                        "article_id": str(article.id),
                        "content": chunk.content,
                        "page_number": chunk.page_number,
                        "section": chunk.section,
                        "heading": chunk.heading,
                        "workspace_id": str(workspace_id) if workspace_id else None
                    })
                
                vector_store.add_chunks(str(org_id), stored_chunks_dicts, embedding_provider)
                db.commit()
                logger.info(f"Successfully auto-crawled and indexed candidate page: {page['url']}")

            return raw_url
        return raw_url

    def process_chat_message(
        self,
        db: Session,
        organization_id: UUID,
        user_id: UUID,
        conversation_id: UUID,
        question: str,
        settings: AISettings,
        workspace_id: UUID = None
    ) -> Message:
        """
        Executes a blocking (non-streaming) RAG query, records the exchange, and returns the message.
        """
        start_time = time.time()
        org_id_str = str(organization_id)
        conv_id_str = str(conversation_id)

        # Detect and crawl any URL pasted directly in the query
        crawled_url = self.check_and_crawl_url_in_question(db, organization_id, workspace_id, question)

        # 1. Moderation Check on user input
        is_safe, reason = SafetyModerator.is_safe_query(question)
        if not is_safe:
            return self._create_safety_error_message(db, conversation_id, question, reason)

        # 2. Retrieve chunks (scoped to organization)
        retrieved_chunks = vector_store.similarity_search(
            organization_id=org_id_str,
            query=question,
            embedding_provider=self.embedding_provider,
            top_k=settings.retrieval_count,
            similarity_threshold=settings.similarity_threshold,
            workspace_id=str(workspace_id) if workspace_id else None
        )

        # 3. Handle trusted-only restriction
        if not retrieved_chunks and settings.answer_only_from_trusted_knowledge:
            # Immediate fallback when no trusted knowledge matches
            fallback_text = "I'm sorry, but I couldn't find any trusted information in my knowledge base to answer your question."
            latency_ms = (time.time() - start_time) * 1000
            
            # Save User message
            user_msg = Message(
                conversation_id=conversation_id,
                role="user",
                content=question
            )
            message_repository.create(db, obj_in=user_msg)

            # Save Assistant message
            assistant_msg = Message(
                conversation_id=conversation_id,
                role="assistant",
                content=fallback_text,
                citations=[],
                latency_ms=latency_ms,
                prompt_tokens=0,
                completion_tokens=0,
                total_tokens=0,
                estimated_cost=0.0
            )
            saved_assistant_msg = message_repository.create(db, obj_in=assistant_msg)
            
            conv = conversation_repository.get(db, conversation_id)
            if conv:
                conv.updated_at = saved_assistant_msg.created_at
                db.commit()
            return saved_assistant_msg

        # 4. Sanitize Context Chunks (Truncate chunks to 1000 chars to avoid CPU prefill latency bottlenecks)
        context_contents = [c["content"][:1000] for c in retrieved_chunks]
        sanitized_contexts = SafetyModerator.sanitize_retrieved_context(context_contents)

        # 5. Fetch the conversation metadata
        conv = conversation_repository.get(db, conversation_id)
        preset_name = "general"
        custom_prompt = conv.system_prompt if conv else None

        # 6. Build prompt with context
        system_msg = PromptBuilder.build_system_message(
            context_chunks=sanitized_contexts,
            preset_name=preset_name,
            custom_system_prompt=custom_prompt
        )

        # 7. Load Conversation History Memory (Workspace and Organization Aware)
        messages_payload = self.memory.get_context_messages(
            db, 
            conv_id_str, 
            system_msg,
            workspace_id=str(workspace_id) if workspace_id else None,
            organization_id=org_id_str
        )
        
        # Append latest user question to payload
        messages_payload.append({"role": "user", "content": question})

        # 8. Call LLM
        llm_settings = {
            "model": conv.model if conv else "qwen2.5-coder:1.5b",
            "temperature": settings.temperature,
            "top_p": settings.top_p,
            "top_k": settings.top_k,
            "max_tokens": settings.max_tokens,
            "context_window": settings.context_window
        }

        response_data = self.llm_provider.generate(messages_payload, llm_settings)
        latency_ms = (time.time() - start_time) * 1000

        # 9. Generate Citations
        citations = CitationGenerator.generate_citations(db, retrieved_chunks)

        # 10. Save User message
        user_msg = Message(
            conversation_id=conversation_id,
            role="user",
            content=question
        )
        message_repository.create(db, obj_in=user_msg)

        # 11. Save Assistant message
        assistant_msg = Message(
            conversation_id=conversation_id,
            role="assistant",
            content=response_data["content"],
            citations=citations,
            latency_ms=latency_ms,
            prompt_tokens=response_data.get("prompt_tokens", 0),
            completion_tokens=response_data.get("completion_tokens", 0),
            total_tokens=response_data.get("total_tokens", 0),
            estimated_cost=round((response_data.get("total_tokens", 0) * 0.0001) / 1000, 6) # mock cost calculation
        )
        saved_assistant_msg = message_repository.create(db, obj_in=assistant_msg)

        # Update conversation timestamp
        if conv:
            conv.updated_at = saved_assistant_msg.created_at
            db.commit()

        return saved_assistant_msg

    async def process_chat_message_stream(
        self,
        db: Session,
        organization_id: UUID,
        conversation_id: UUID,
        question: str,
        settings: AISettings,
        workspace_id: UUID = None
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Asynchronously streams LLM response tokens, yields JSON payloads, and logs the final chat record.
        """
        start_time = time.time()
        org_id_str = str(organization_id)
        conv_id_str = str(conversation_id)

        # Detect and crawl any URL pasted directly in the query
        self.check_and_crawl_url_in_question(db, organization_id, workspace_id, question)

        # 1. Moderation check
        is_safe, reason = SafetyModerator.is_safe_query(question)
        if not is_safe:
            yield {
                "event": "error",
                "content": reason,
                "conversation_id": str(conversation_id)
            }
            return

        # 2. Retrieve chunks (scoped to organization)
        retrieved_chunks = vector_store.similarity_search(
            organization_id=org_id_str,
            query=question,
            embedding_provider=self.embedding_provider,
            top_k=settings.retrieval_count,
            similarity_threshold=settings.similarity_threshold,
            workspace_id=str(workspace_id) if workspace_id else None
        )

        # 3. Handle trusted-only restriction
        if not retrieved_chunks and settings.answer_only_from_trusted_knowledge:
            fallback_text = "I'm sorry, but I couldn't find any trusted information in my knowledge base to answer your question."
            
            yield {
                "event": "citations",
                "citations": [],
                "conversation_id": str(conversation_id)
            }
            
            # Stream the fallback text
            words = fallback_text.split(" ")
            for i, word in enumerate(words):
                token = word if i == 0 else " " + word
                yield {
                    "event": "token",
                    "token": token,
                    "conversation_id": str(conversation_id)
                }
                time.sleep(0.02) # minimal delay for typewriter effect

            latency_ms = (time.time() - start_time) * 1000

            # Save User message
            user_msg = Message(
                conversation_id=conversation_id,
                role="user",
                content=question
            )
            message_repository.create(db, obj_in=user_msg)

            # Save Assistant message
            assistant_msg = Message(
                conversation_id=conversation_id,
                role="assistant",
                content=fallback_text,
                citations=[],
                latency_ms=latency_ms,
                prompt_tokens=0,
                completion_tokens=0,
                total_tokens=0,
                estimated_cost=0.0
            )
            saved_msg = message_repository.create(db, obj_in=assistant_msg)
            
            conv = conversation_repository.get(db, conversation_id)
            if conv:
                conv.updated_at = saved_msg.created_at
                db.commit()

            yield {
                    "event": "completed",
                    "message_id": str(saved_msg.id),
                    "content": fallback_text,
                    "conversation_id": str(conversation_id)
                }
            return

        # 4. Sanitize Context (Truncate chunks to 1000 chars to avoid CPU prefill latency bottlenecks)
        context_contents = [c["content"][:1000] for c in retrieved_chunks]
        sanitized_contexts = SafetyModerator.sanitize_retrieved_context(context_contents)

        # 5. Fetch conversation
        conv = conversation_repository.get(db, conversation_id)
        preset_name = "general"
        custom_prompt = conv.system_prompt if conv else None

        # 6. Build system prompt
        system_msg = PromptBuilder.build_system_message(
            context_chunks=sanitized_contexts,
            preset_name=preset_name,
            custom_system_prompt=custom_prompt
        )

        # 7. Load Conversation History Memory (Workspace and Organization Aware)
        messages_payload = self.memory.get_context_messages(
            db, 
            conv_id_str, 
            system_msg,
            workspace_id=str(workspace_id) if workspace_id else None,
            organization_id=org_id_str
        )
        messages_payload.append({"role": "user", "content": question})

        # 8. Generate citations
        citations = CitationGenerator.generate_citations(db, retrieved_chunks)

        # 9. Start streaming LLM
        llm_settings = {
            "model": conv.model if conv else "qwen2.5-coder:1.5b",
            "temperature": settings.temperature,
            "top_p": settings.top_p,
            "top_k": settings.top_k,
            "max_tokens": settings.max_tokens,
            "context_window": settings.context_window
        }

        full_response_text = ""
        try:
            async for token in self.llm_provider.generate_stream(messages_payload, llm_settings):
                full_response_text += token
                yield {
                    "event": "token",
                    "token": token,
                    "conversation_id": str(conversation_id)
                }
        except Exception as stream_err:
            yield {
                "event": "error",
                "content": f"Streaming interruption: {stream_err}",
                "conversation_id": str(conversation_id)
            }
            return

        latency_ms = (time.time() - start_time) * 1000

        # Save logs to database in streaming context
        try:
            # 10. Save User message
            user_msg = Message(
                conversation_id=conversation_id,
                role="user",
                content=question
            )
            message_repository.create(db, obj_in=user_msg)

            # Mock token estimation
            p_tokens = len(json.dumps(messages_payload)) // 4
            c_tokens = len(full_response_text) // 4

            # 11. Save Assistant message
            assistant_msg = Message(
                conversation_id=conversation_id,
                role="assistant",
                content=full_response_text,
                citations=citations,
                latency_ms=latency_ms,
                prompt_tokens=p_tokens,
                completion_tokens=c_tokens,
                total_tokens=p_tokens + c_tokens,
                estimated_cost=round(((p_tokens + c_tokens) * 0.0001) / 1000, 6)
            )
            saved_msg = message_repository.create(db, obj_in=assistant_msg)

            if conv:
                conv.updated_at = saved_msg.created_at
                db.commit()

            # Yield completion confirmation event
            yield {
                "event": "completed",
                "message_id": str(saved_msg.id),
                "content": full_response_text,
                "citations": citations,
                "conversation_id": str(conversation_id)
            }
        except Exception as save_err:
            logger.error(f"Error saving stream logs: {save_err}")

    def _create_safety_error_message(self, db: Session, conversation_id: UUID, question: str, reason: str) -> Message:
        # Save unsafe user inquiry
        user_msg = Message(
            conversation_id=conversation_id,
            role="user",
            content=question
        )
        message_repository.create(db, obj_in=user_msg)

        # Save assistant blocked message
        assistant_msg = Message(
            conversation_id=conversation_id,
            role="assistant",
            content=f"Moderation Guardrails Blocked: {reason}",
            latency_ms=1.0,
            prompt_tokens=0,
            completion_tokens=0,
            total_tokens=0,
            estimated_cost=0.0
        )
        return message_repository.create(db, obj_in=assistant_msg)


rag_engine = RAGEngine()
