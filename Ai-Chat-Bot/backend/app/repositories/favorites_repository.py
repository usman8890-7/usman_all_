from typing import Optional, List
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import Favorite


class FavoriteRepository(BaseRepository[Favorite]):
    def __init__(self):
        super().__init__(Favorite)

    def get_by_user(self, db: Session, user_id: str, organization_id: str) -> List[Favorite]:
        return db.query(Favorite).filter(
            Favorite.user_id == user_id,
            Favorite.organization_id == organization_id
        ).order_by(Favorite.created_at.desc()).all()

    def get_existing(self, db: Session, user_id: str, item_type: str, item_id: str) -> Optional[Favorite]:
        return db.query(Favorite).filter(
            Favorite.user_id == user_id,
            Favorite.item_type == item_type,
            Favorite.item_id == item_id
        ).first()


favorite_repository = FavoriteRepository()
