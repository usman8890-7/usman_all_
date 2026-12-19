from typing import List
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import SearchHistory


class SearchHistoryRepository(BaseRepository[SearchHistory]):
    def __init__(self):
        super().__init__(SearchHistory)

    def get_by_user(self, db: Session, user_id: str, *, limit: int = 20) -> List[SearchHistory]:
        return db.query(SearchHistory).filter(
            SearchHistory.user_id == user_id
        ).order_by(SearchHistory.created_at.desc()).limit(limit).all()


search_history_repository = SearchHistoryRepository()
