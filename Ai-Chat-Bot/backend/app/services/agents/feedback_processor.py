from sqlalchemy.orm import Session
from app.models.models import SyncFeedback, KnowledgeArticle
from typing import Dict, Any, Optional
from loguru import logger

class FeedbackProcessor:
    @staticmethod
    def process_feedback(
        db: Session,
        organization_id: str,
        message_id: Optional[str],
        rating_type: str,
        score: Optional[int] = None,
        correction: Optional[str] = None,
        comment: Optional[str] = None,
        category: Optional[str] = None
    ) -> SyncFeedback:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)
        if isinstance(message_id, str):
            message_id = uuid.UUID(message_id)

        fb = SyncFeedback(
            organization_id=organization_id,
            message_id=message_id,
            rating_type=rating_type,
            score=score,
            correction=correction,
            comment=comment,
            category=category,
            status="pending"
        )
        db.add(fb)
        db.commit()
        db.refresh(fb)

        if correction and category == "knowledge_gap":
            logger.info("Human Correction detected under knowledge_gap category. Triggering knowledge validation update...")
            article = KnowledgeArticle(
                organization_id=organization_id,
                title=f"User Correction - Category: {category}",
                content=correction,
                source="user_feedback"
            )
            db.add(article)
            db.commit()
            logger.info("Created a validation article based on human correction.")
            fb.status = "processed"
            db.commit()

        return fb

feedback_processor = FeedbackProcessor()
