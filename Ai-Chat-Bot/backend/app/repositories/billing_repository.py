from typing import Optional, List
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import Plan, BillingProfile, Subscription, Invoice, UsageStatistic

class PlanRepository(BaseRepository[Plan]):
    def __init__(self):
        super().__init__(Plan)

    def get_by_name(self, db: Session, name: str) -> Optional[Plan]:
        return db.query(Plan).filter(Plan.name == name).first()

class BillingProfileRepository(BaseRepository[BillingProfile]):
    def __init__(self):
        super().__init__(BillingProfile)

    def get_by_org(self, db: Session, organization_id: str) -> Optional[BillingProfile]:
        return db.query(BillingProfile).filter(BillingProfile.organization_id == organization_id).first()

class SubscriptionRepository(BaseRepository[Subscription]):
    def __init__(self):
        super().__init__(Subscription)

    def get_by_org(self, db: Session, organization_id: str) -> Optional[Subscription]:
        return db.query(Subscription).filter(Subscription.organization_id == organization_id).first()

class InvoiceRepository(BaseRepository[Invoice]):
    def __init__(self):
        super().__init__(Invoice)

    def get_by_org(self, db: Session, organization_id: str) -> List[Invoice]:
        return db.query(Invoice).filter(Invoice.organization_id == organization_id).order_by(Invoice.created_at.desc()).all()

class UsageStatisticRepository(BaseRepository[UsageStatistic]):
    def __init__(self):
        super().__init__(UsageStatistic)

    def get_by_org(self, db: Session, organization_id: str) -> Optional[UsageStatistic]:
        return db.query(UsageStatistic).filter(UsageStatistic.organization_id == organization_id).first()

    def get_by_workspace(self, db: Session, workspace_id: str) -> Optional[UsageStatistic]:
        return db.query(UsageStatistic).filter(UsageStatistic.workspace_id == workspace_id).first()

plan_repository = PlanRepository()
billing_profile_repository = BillingProfileRepository()
subscription_repository = SubscriptionRepository()
invoice_repository = InvoiceRepository()
usage_statistic_repository = UsageStatisticRepository()
