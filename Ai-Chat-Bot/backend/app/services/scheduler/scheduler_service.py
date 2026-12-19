import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from loguru import logger
import traceback

from app.core.database import SessionLocal
from app.models.models import Crawler, Connector
from app.services.scheduler.sync_pipeline import run_sync_pipeline

class SchedulerService:
    def __init__(self, interval_seconds: int = 15):
        self.interval_seconds = interval_seconds
        self.is_running = False
        self.task = None

    def start(self):
        if self.is_running:
            return
        self.is_running = True
        self.task = asyncio.create_task(self._scheduler_loop())
        logger.info("Background Knowledge Scheduler started successfully.")

    def stop(self):
        self.is_running = False
        if self.task:
            self.task.cancel()
            logger.info("Background Knowledge Scheduler stopped.")

    async def _scheduler_loop(self):
        while self.is_running:
            try:
                await self._check_and_trigger_jobs()
            except Exception as e:
                logger.error(f"Error in scheduler check loop: {e}\n{traceback.format_exc()}")
            await asyncio.sleep(self.interval_seconds)

    async def _check_and_trigger_jobs(self):
        db = SessionLocal()
        try:
            now = datetime.now(timezone.utc)

            # 1. Check Crawlers
            crawlers = db.query(Crawler).filter(Crawler.status == "active").all()
            for crawler in crawlers:
                if self._should_run(crawler.schedule, crawler.last_run, now):
                    logger.info(f"Triggering scheduled sync job for crawler {crawler.name} ({crawler.id})")
                    asyncio.create_task(self._safe_run_crawler(crawler.id))

            # 2. Check Connectors
            connectors = db.query(Connector).filter(Connector.status == "active").all()
            for connector in connectors:
                if self._should_run(connector.schedule, connector.last_run, now):
                    logger.info(f"Triggering scheduled sync job for connector {connector.name} ({connector.id})")
                    asyncio.create_task(self._safe_run_connector(connector.id))

        finally:
            db.close()

    def _should_run(self, schedule: str, last_run: datetime, now: datetime) -> bool:
        if not schedule:
            return False
        if not last_run:
            return True

        time_diff = now - last_run

        if schedule == "hourly":
            return time_diff >= timedelta(hours=1)
        elif schedule == "daily":
            return time_diff >= timedelta(days=1)
        elif schedule == "weekly":
            return time_diff >= timedelta(weeks=1)
        elif schedule == "monthly":
            return time_diff >= timedelta(days=30)
        
        return False

    async def _safe_run_crawler(self, crawler_id):
        db = SessionLocal()
        try:
            await run_sync_pipeline(db, crawler_id=crawler_id)
        except Exception as e:
            logger.error(f"Background run crawler failed for {crawler_id}: {e}")
        finally:
            db.close()

    async def _safe_run_connector(self, connector_id):
        db = SessionLocal()
        try:
            await run_sync_pipeline(db, connector_id=connector_id)
        except Exception as e:
            logger.error(f"Background run connector failed for {connector_id}: {e}")
        finally:
            db.close()

scheduler_service = SchedulerService()
