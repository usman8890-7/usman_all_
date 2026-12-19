from typing import List, Dict, Any
from sqlalchemy.orm import Session
from app.repositories.document_repository import document_repository
from app.repositories.knowledge_repository import knowledge_article_repository
from uuid import UUID
from urllib.parse import urlparse


class CitationGenerator:
    @staticmethod
    def generate_citations(db: Session, retrieved_chunks: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Processes matched search chunks and decorates them with full Document or Article titles.
        """
        citations = []
        # Cache titles in memory to prevent N+1 database queries
        doc_cache = {}
        art_cache = {}

        for chunk in retrieved_chunks:
            source_info = {
                "chunk_id": chunk["chunk_id"],
                "chunk_index": chunk.get("chunk_index"),
                "confidence_score": round(chunk["score"], 4),
                "page_number": chunk.get("page_number"),
                "section": chunk.get("section"),
                "heading": chunk.get("heading"),
                "content_snippet": chunk["content"][:200] + "..." if len(chunk["content"]) > 200 else chunk["content"]
            }

            # If chunk is from an uploaded document
            if chunk.get("document_id") and chunk.get("document_id") != "None":
                doc_id = chunk["document_id"]
                if doc_id not in doc_cache:
                    try:
                        doc = document_repository.get(db, UUID(doc_id))
                        doc_cache[doc_id] = doc.original_name if doc else "Unknown File"
                    except ValueError:
                        doc_cache[doc_id] = "Unknown File"
                source_info["source_type"] = "document"
                source_info["source_id"] = doc_id
                source_info["source_name"] = doc_cache[doc_id]
                source_info["source_url"] = f"/dashboard/documents?id={doc_id}"

            # If chunk is from a knowledge base article
            elif chunk.get("article_id") and chunk.get("article_id") != "None":
                art_id = chunk["article_id"]
                art_title = "Unknown Article"
                if art_id not in art_cache:
                    try:
                        art = knowledge_article_repository.get(db, UUID(art_id))
                        if art:
                            art_title = art.title
                        art_cache[art_id] = art_title
                    except ValueError:
                        art_cache[art_id] = "Unknown Article"
                source_info["source_type"] = "article"
                source_info["source_id"] = art_id
                source_info["source_name"] = art_cache[art_id]

                # Fetch original crawled URL or reconstruct one
                from app.models.models import CrawledPage, Crawler
                source_url = None
                try:
                    crawled = db.query(CrawledPage).filter(CrawledPage.article_id == UUID(art_id)).first()
                    if crawled:
                        source_url = crawled.url
                except Exception:
                    pass

                if not source_url:
                    # Fallback reconstruction logic based on crawlers root_url
                    try:
                        title_lower = art_title.lower()
                        crawlers = db.query(Crawler).all()
                        for c in crawlers:
                            parsed = urlparse(c.root_url)
                            domain = parsed.netloc.replace("www.", "")
                            domain_clean = domain.split(".")[0]
                            if domain_clean in title_lower or c.name.lower() in title_lower:
                                base = c.root_url.rstrip("/")
                                if "about" in title_lower:
                                    source_url = f"{base}/about-us/" if "nbmh" in title_lower else f"{base}/about/"
                                    break
                                elif "contact" in title_lower:
                                    source_url = f"{base}/contact/"
                                    break
                                elif "project" in title_lower:
                                    source_url = f"{base}/projects/"
                                    break
                                elif "product" in title_lower:
                                    source_url = f"{base}/products/"
                                    break
                                elif "service" in title_lower:
                                    source_url = f"{base}/services/"
                                    break
                                elif "home" in title_lower:
                                    source_url = f"{base}/"
                                    break
                                source_url = base
                                break
                    except Exception:
                        pass
                
                if source_url:
                    source_info["source_url"] = source_url

            citations.append(source_info)

        return citations
