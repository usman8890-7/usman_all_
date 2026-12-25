from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.models import NewsletterSubscriber
from app.database.session import get_db

router = APIRouter(prefix="/newsletter", tags=["Newsletter"])


class NewsletterSubscribeRequest(BaseModel):
    email: str = Field(..., description="Email address to subscribe")


@router.post("/subscribe")
async def subscribe_newsletter(
    req: NewsletterSubscribeRequest,
    db: AsyncSession = Depends(get_db),
):
    email_clean = req.email.strip().lower()
    if "@" not in email_clean or len(email_clean) < 3:
         raise HTTPException(status_code=400, detail="Invalid email address format.")

    # Check if already subscribed
    stmt = select(NewsletterSubscriber).where(NewsletterSubscriber.email == email_clean)
    result = await db.execute(stmt)
    existing = result.scalar_one_or_none()

    if existing:
         return {
             "status": "already_subscribed",
             "message": "You are already subscribed to our newsletter!",
         }

    new_sub = NewsletterSubscriber(email=email_clean)
    db.add(new_sub)
    await db.commit()

    return {
        "status": "success",
        "message": "Successfully subscribed to the Solid Strategy newsletter!",
    }
