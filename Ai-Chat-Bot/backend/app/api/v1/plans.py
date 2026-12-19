from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.schemas.billing import PlanResponse
from app.services.billing_service import billing_service

router = APIRouter(prefix="/plans", tags=["Billing Plans"])

@router.get("/", response_model=List[PlanResponse])
def get_plans(
    db: Session = Depends(get_db)
):
    return billing_service.get_plans(db)
