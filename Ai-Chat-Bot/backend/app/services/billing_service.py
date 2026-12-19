from datetime import datetime, timezone, timedelta
from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import Plan, BillingProfile, Subscription, Invoice, UsageStatistic
from app.repositories.billing_repository import plan_repository, billing_profile_repository, subscription_repository, invoice_repository, usage_statistic_repository

class BillingService:
    def get_plans(self, db: Session) -> List[Plan]:
        return plan_repository.get_multi(db, limit=100)

    def get_subscription(self, db: Session, organization_id: UUID) -> Subscription:
        sub = subscription_repository.get_by_org(db, organization_id)
        if not sub:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No subscription details found for this organization"
            )
        return sub

    def change_subscription_plan(self, db: Session, organization_id: UUID, plan_id: UUID) -> Subscription:
        sub = self.get_subscription(db, organization_id)
        plan = plan_repository.get(db, plan_id)
        if not plan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Requested plan does not exist"
            )

        # Update Subscription
        sub.plan_id = plan_id
        sub.current_period_start = datetime.now(timezone.utc)
        sub.current_period_end = datetime.now(timezone.utc) + timedelta(days=30)
        db.commit()
        db.refresh(sub)

        # Create corresponding invoice
        invoice_number = f"INV-{datetime.now().strftime('%Y%m%d%H%M')}-{str(organization_id)[:4].upper()}"
        invoice = Invoice(
            organization_id=organization_id,
            invoice_number=invoice_number,
            plan_name=plan.name,
            amount=plan.price,
            currency=plan.currency,
            status="paid" if plan.price > 0 else "void",
            due_date=datetime.now(timezone.utc),
            paid_date=datetime.now(timezone.utc) if plan.price > 0 else None
        )
        invoice_repository.create(db, obj_in=invoice)

        return sub

    def get_billing_profile(self, db: Session, organization_id: UUID) -> BillingProfile:
        profile = billing_profile_repository.get_by_org(db, organization_id)
        if not profile:
            # Create a default billing profile if none exists
            profile = BillingProfile(
                organization_id=organization_id,
                billing_email=None,
                card_brand=None,
                card_last4=None
            )
            profile = billing_profile_repository.create(db, obj_in=profile)
        return profile

    def update_billing_profile(
        self,
        db: Session,
        organization_id: UUID,
        *,
        billing_email: Optional[str] = None,
        card_brand: Optional[str] = None,
        card_last4: Optional[str] = None
    ) -> BillingProfile:
        profile = self.get_billing_profile(db, organization_id)
        update_data = {}
        if billing_email is not None:
            update_data["billing_email"] = billing_email
        if card_brand is not None:
            update_data["card_brand"] = card_brand
        if card_last4 is not None:
            update_data["card_last4"] = card_last4

        return billing_profile_repository.update(db, db_obj=profile, obj_in=update_data)

    def list_invoices(self, db: Session, organization_id: UUID) -> List[Invoice]:
        return invoice_repository.get_by_org(db, organization_id)

    # Usage limits enforcement
    def verify_usage_limit(self, db: Session, organization_id: UUID, metric: str) -> None:
        sub = self.get_subscription(db, organization_id)
        plan = sub.plan
        
        usage = usage_statistic_repository.get_by_org(db, organization_id)
        if not usage:
            return # No statistics logged yet

        limit = getattr(plan, f"limit_{metric}", None)
        current = getattr(usage, f"{metric}_count", 0) if metric != "storage_mb" else (usage.storage_bytes / (1024 * 1024))

        if limit is not None and current >= limit:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Subscription limit exceeded for: {metric} (Limit: {limit}, Current: {current})"
            )

    def record_usage(self, db: Session, organization_id: UUID, metric: str, amount: int = 1) -> UsageStatistic:
        usage = usage_statistic_repository.get_by_org(db, organization_id)
        if not usage:
            usage = UsageStatistic(
                organization_id=organization_id,
                workspace_id=None,
                messages_count=0,
                storage_bytes=0,
                documents_count=0,
                api_calls_count=0,
                training_jobs_count=0,
                chatbots_count=0
            )
            usage = usage_statistic_repository.create(db, obj_in=usage)

        field_name = f"{metric}_count" if metric != "storage_bytes" else "storage_bytes"
        if hasattr(usage, field_name):
            val = getattr(usage, field_name) or 0
            setattr(usage, field_name, val + amount)
            db.commit()
            db.refresh(usage)
        return usage

billing_service = BillingService()
