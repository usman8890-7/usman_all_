from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from uuid import UUID
from typing import Optional
from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership, OrgRoleChecker
from app.models.models import OrganizationMember
from app.schemas.billing import SubscriptionResponse, BillingProfileResponse
from app.services.billing_service import billing_service

router = APIRouter(prefix="/subscriptions", tags=["Subscriptions"])

@router.get("/", response_model=SubscriptionResponse)
def get_subscription(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return billing_service.get_subscription(db, organization_id=membership.organization_id)

@router.post("/upgrade", response_model=SubscriptionResponse)
def upgrade_subscription(
    plan_id: UUID = Query(...),
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return billing_service.change_subscription_plan(db, organization_id=membership.organization_id, plan_id=plan_id)

@router.get("/billing-profile", response_model=BillingProfileResponse)
def get_billing_profile(
    membership: OrganizationMember = Depends(get_current_org_membership),
    db: Session = Depends(get_db)
):
    return billing_service.get_billing_profile(db, organization_id=membership.organization_id)

@router.put("/billing-profile", response_model=BillingProfileResponse)
def update_billing_profile(
    billing_email: Optional[str] = None,
    card_brand: Optional[str] = None,
    card_last4: Optional[str] = None,
    membership: OrganizationMember = Depends(OrgRoleChecker(["owner", "admin"])),
    db: Session = Depends(get_db)
):
    return billing_service.update_billing_profile(
        db,
        organization_id=membership.organization_id,
        billing_email=billing_email,
        card_brand=card_brand,
        card_last4=card_last4
    )
