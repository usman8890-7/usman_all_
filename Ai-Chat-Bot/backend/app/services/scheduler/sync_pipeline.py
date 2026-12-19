from datetime import datetime, timezone
import uuid
from sqlalchemy.orm import Session
from loguru import logger

from app.models.models import Crawler, Connector, CrawledPage, SyncJob, KnowledgeArticle, KnowledgeCategory
from app.services.crawler.crawler_engine import CrawlerEngine
from app.services.crawler.deduplicator import Deduplicator
from app.services.crawler.change_detector import ChangeDetector
from app.services.connectors.folder_connector import FolderConnector
from app.services.connectors.rss_connector import RssConnector
from app.services.connectors.api_connector import ApiConnector
from app.services.chunking_service import ChunkingEngine
from app.services.ai_engine.vectorstore import vector_store
from app.services.ai_engine.embeddings import get_embedding_provider

async def run_sync_pipeline(db: Session, crawler_id: uuid.UUID = None, connector_id: uuid.UUID = None) -> uuid.UUID:
    """
    Executes the sync pipeline for a Crawler or a Connector.
    Synchronizes the extracted pages into the database KnowledgeArticle and local VectorStore index.
    """
    crawler = None
    connector = None
    org_id = None
    workspace_id = None

    if crawler_id:
        crawler = db.query(Crawler).filter(Crawler.id == crawler_id).first()
        if not crawler:
            raise ValueError(f"Crawler {crawler_id} not found")
        org_id = crawler.organization_id
        workspace_id = crawler.workspace_id
        crawler.status = "crawling"
    elif connector_id:
        connector = db.query(Connector).filter(Connector.id == connector_id).first()
        if not connector:
            raise ValueError(f"Connector {connector_id} not found")
        org_id = connector.organization_id
        workspace_id = connector.workspace_id
        connector.status = "syncing"
    else:
        raise ValueError("Must provide either crawler_id or connector_id")

    db.commit()

    job = SyncJob(
        crawler_id=crawler_id,
        connector_id=connector_id,
        organization_id=org_id,
        status="running",
        started_at=datetime.now(timezone.utc)
    )
    db.add(job)
    db.commit()

    try:
        pages_to_sync = []

        # 2. Fetch data based on source
        if crawler:
            engine = CrawlerEngine(
                override_robots=False,
                rate_limit_delay=0.1
            )
            # Fetch all crawled pages
            crawled_results = await engine.crawl(
                root_url=crawler.root_url,
                depth_limit=crawler.depth_limit,
                page_limit=crawler.page_limit
            )
            for url, val in crawled_results.items():
                pages_to_sync.append({
                    "url": url,
                    "title": val["title"],
                    "content": val["content"],
                    "metadata": val["metadata"]
                })
        else:
            # Connect and read from connector
            conn = None
            if connector.type == "local_folder":
                conn = FolderConnector(connector.config.get("folder_path"))
            elif connector.type == "rss_feed":
                conn = RssConnector(connector.config.get("feed_url"))
            elif connector.type == "REST_api":
                conn = ApiConnector(
                    api_url=connector.config.get("api_url"),
                    headers=connector.config.get("headers"),
                    data_key=connector.config.get("data_key")
                )
            else:
                raise NotImplementedError(f"Connector type {connector.type} not implemented")

            conn.connect()
            pages_to_sync = conn.read()
            conn.disconnect()

        # 3. Quality validation, clean content, and generate current checksums
        valid_pages_map = {}
        for item in pages_to_sync:
            url = item["url"]
            content = item["content"]
            title = item["title"]

            # Quality checks
            if not content.strip() or len(content) < 20:
                continue

            checksum = Deduplicator.compute_checksum(content)
            valid_pages_map[url] = {
                "title": title,
                "content": content,
                "checksum": checksum,
                "metadata": item.get("metadata", {})
            }

        # 4. Load previously synced pages for change detection
        prev_pages_query = db.query(CrawledPage)
        if crawler_id:
            prev_pages_query = prev_pages_query.filter(CrawledPage.crawler_id == crawler_id)
        else:
            prev_pages_query = prev_pages_query.filter(CrawledPage.connector_id == connector_id)
        
        prev_pages = prev_pages_query.all()
        old_pages_map = {p.url: p.checksum for p in prev_pages}
        old_pages_by_url = {p.url: p for p in prev_pages}

        new_pages_map = {url: val["checksum"] for url, val in valid_pages_map.items()}

        added_urls, updated_urls, deleted_urls = ChangeDetector.detect_changes(old_pages_map, new_pages_map)

        # Ensure we have a default category for the crawler or connector
        category_name = crawler.name if crawler else connector.name
        category = db.query(KnowledgeCategory).filter(
            KnowledgeCategory.organization_id == org_id,
            KnowledgeCategory.name == category_name
        ).first()

        if not category:
            category = KnowledgeCategory(
                organization_id=org_id,
                name=category_name,
                description=f"Auto-created category for sync source {category_name}"
            )
            db.add(category)
            db.commit()
            db.refresh(category)

        embedding_provider = get_embedding_provider()
        chunker = ChunkingEngine(chunk_size=500, overlap=50)

        # 5. Process deleted pages
        for url in deleted_urls:
            old_p = old_pages_by_url[url]
            if old_p.article_id:
                # Remove from vector index
                vector_store.delete_article_chunks(str(org_id), str(old_p.article_id))
                # Delete knowledge article from DB
                db.query(KnowledgeArticle).filter(KnowledgeArticle.id == old_p.article_id).delete()
            db.delete(old_p)
            job.pages_deleted += 1

        db.commit()

        # 6. Process added pages
        for url in added_urls:
            page_info = valid_pages_map[url]
            # Create KnowledgeArticle
            article = KnowledgeArticle(
                organization_id=org_id,
                workspace_id=workspace_id,
                category_id=category.id,
                title=page_info["title"],
                content=page_info["content"],
                source="import",
                status="published"
            )
            db.add(article)
            db.commit()
            db.refresh(article)

            # Store mapping in crawled_pages
            crawled_page = CrawledPage(
                crawler_id=crawler_id,
                connector_id=connector_id,
                url=url,
                checksum=page_info["checksum"],
                article_id=article.id,
                status="success",
                word_count=len(page_info["content"].split())
            )
            db.add(crawled_page)

            # Chunk and embed
            chunks = chunker.chunk(page_info["content"], strategy="paragraph")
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
            job.pages_added += 1

        db.commit()

        # 7. Process updated pages
        for url in updated_urls:
            page_info = valid_pages_map[url]
            old_p = old_pages_by_url[url]

            # Update KnowledgeArticle
            article = db.query(KnowledgeArticle).filter(KnowledgeArticle.id == old_p.article_id).first()
            if not article:
                article = KnowledgeArticle(
                    organization_id=org_id,
                    workspace_id=workspace_id,
                    category_id=category.id,
                    title=page_info["title"],
                    content=page_info["content"],
                    source="import",
                    status="published"
                )
                db.add(article)
                db.commit()
                db.refresh(article)
                old_p.article_id = article.id

            article.title = page_info["title"]
            article.content = page_info["content"]
            article.version += 1
            article.updated_at = datetime.now(timezone.utc)

            # Update mapping record
            old_p.checksum = page_info["checksum"]
            old_p.word_count = len(page_info["content"].split())
            old_p.updated_at = datetime.now(timezone.utc)

            # Re-index chunks
            vector_store.delete_article_chunks(str(org_id), str(article.id))

            chunks = chunker.chunk(page_info["content"], strategy="paragraph")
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
            job.pages_updated += 1

        db.commit()

        # Finalize job log
        job.pages_crawled = len(valid_pages_map)
        job.status = "completed"
        job.completed_at = datetime.now(timezone.utc)
        
        # Update run timestamps
        if crawler:
            crawler.status = "active"
            crawler.last_run = datetime.now(timezone.utc)
        else:
            connector.status = "active"
            connector.last_run = datetime.now(timezone.utc)

        db.commit()
        logger.info(f"Sync completed successfully for {category_name}. Added: {job.pages_added}, Updated: {job.pages_updated}, Deleted: {job.pages_deleted}")

    except Exception as e:
        logger.error(f"Sync pipeline failed: {e}")
        job.status = "failed"
        job.error_message = str(e)
        job.completed_at = datetime.now(timezone.utc)
        
        if crawler:
            crawler.status = "active"
        else:
            connector.status = "active"

        db.commit()

    return job.id
