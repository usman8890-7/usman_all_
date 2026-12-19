from fastapi import APIRouter, Depends, status, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from uuid import UUID
from typing import List

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, Crawler
from app.schemas.sync import CrawlerCreate, CrawlerUpdate, CrawlerResponse
from app.services.scheduler.sync_pipeline import run_sync_pipeline

router = APIRouter(prefix="/crawlers", tags=["Crawlers"])

@router.post("/", response_model=CrawlerResponse, status_code=status.HTTP_201_CREATED)
def create_crawler(
    payload: CrawlerCreate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    crawler = Crawler(
        organization_id=membership.organization_id,
        workspace_id=payload.workspace_id,
        name=payload.name,
        root_url=payload.root_url,
        depth_limit=payload.depth_limit,
        page_limit=payload.page_limit,
        schedule=payload.schedule,
        status="inactive"
    )
    db.add(crawler)
    db.commit()
    db.refresh(crawler)
    return crawler

@router.get("/", response_model=List[CrawlerResponse])
def list_crawlers(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return db.query(Crawler).filter(Crawler.organization_id == membership.organization_id).all()

@router.get("/{crawler_id}", response_model=CrawlerResponse)
def get_crawler(
    crawler_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    crawler = db.query(Crawler).filter(
        Crawler.id == crawler_id,
        Crawler.organization_id == membership.organization_id
    ).first()
    if not crawler:
        raise HTTPException(status_code=404, detail="Crawler not found")
    return crawler

@router.put("/{crawler_id}", response_model=CrawlerResponse)
def update_crawler(
    crawler_id: UUID,
    payload: CrawlerUpdate,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    crawler = db.query(Crawler).filter(
        Crawler.id == crawler_id,
        Crawler.organization_id == membership.organization_id
    ).first()
    if not crawler:
        raise HTTPException(status_code=404, detail="Crawler not found")

    update_data = payload.model_dump(exclude_unset=True)
    for k, v in update_data.items():
        setattr(crawler, k, v)
    
    db.commit()
    db.refresh(crawler)
    return crawler

@router.delete("/{crawler_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_crawler(
    crawler_id: UUID,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    crawler = db.query(Crawler).filter(
        Crawler.id == crawler_id,
        Crawler.organization_id == membership.organization_id
    ).first()
    if not crawler:
        raise HTTPException(status_code=404, detail="Crawler not found")
    
    db.delete(crawler)
    db.commit()
    return None

async def _bg_run_crawler(crawler_id: UUID):
    from app.core.database import SessionLocal
    db = SessionLocal()
    try:
        await run_sync_pipeline(db, crawler_id=crawler_id)
    except Exception as e:
        from loguru import logger
        logger.error(f"Background manual crawler sync failed: {e}")
    finally:
        db.close()

@router.post("/{crawler_id}/sync", status_code=status.HTTP_202_ACCEPTED)
def trigger_crawler_sync(
    crawler_id: UUID,
    background_tasks: BackgroundTasks,
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    crawler = db.query(Crawler).filter(
        Crawler.id == crawler_id,
        Crawler.organization_id == membership.organization_id
    ).first()
    if not crawler:
        raise HTTPException(status_code=404, detail="Crawler not found")

    if crawler.status in ["crawling", "syncing"]:
        raise HTTPException(status_code=400, detail="Crawler is already running")

    from app.core.config import settings
    if settings.ENV != "testing":
        background_tasks.add_task(_bg_run_crawler, crawler.id)
    return {"message": "Crawler sync job triggered in background"}
