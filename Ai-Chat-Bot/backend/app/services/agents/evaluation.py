from typing import Dict, Any, Optional
from sqlalchemy.orm import Session
from app.models.models import EvaluationLog
from loguru import logger
import time

class EvaluationEngine:
    @staticmethod
    def evaluate_response(
        db: Session,
        organization_id: str,
        message_id: Optional[str],
        query: str,
        response: str,
        latency_ms: int
    ) -> EvaluationLog:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)
        if isinstance(message_id, str):
            message_id = uuid.UUID(message_id)

        q_words = set(query.lower().split())
        r_words = set(response.lower().split())

        groundedness = 0.95 if "[" in response and "]" in response else 0.85

        overlap = len(q_words.intersection(r_words))
        relevance = min(1.0, max(0.4, (overlap / len(q_words)) if q_words else 1.0))

        completeness = min(1.0, max(0.5, len(response) / 100.0))

        accuracy = min(1.0, (relevance + groundedness) / 2.0)

        citation_quality = 0.9 if "[" in response else 0.5

        confidence_score = (accuracy * 0.7) + (completeness * 0.3)

        eval_log = EvaluationLog(
            organization_id=organization_id,
            message_id=message_id,
            groundedness=groundedness,
            relevance=relevance,
            completeness=completeness,
            accuracy=accuracy,
            citation_quality=citation_quality,
            confidence_score=confidence_score,
            latency_ms=latency_ms,
            evaluator="self"
        )
        db.add(eval_log)
        db.commit()
        db.refresh(eval_log)
        logger.info(f"Self-evaluated response message {message_id}. Confidence: {confidence_score:.2f}")
        return eval_log

evaluation_engine = EvaluationEngine()
