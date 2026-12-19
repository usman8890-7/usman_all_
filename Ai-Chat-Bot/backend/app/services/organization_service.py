import secrets
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from sqlalchemy.orm import Session
from uuid import UUID
from fastapi import HTTPException, status
from app.models.models import Organization, OrganizationMember, Invitation, Workspace, User, Plan, Subscription, UsageStatistic
from app.repositories.organization_repository import organization_repository, organization_member_repository, invitation_repository
from app.repositories.workspace_repository import workspace_repository
from app.repositories.billing_repository import plan_repository, subscription_repository, usage_statistic_repository
from app.schemas.organization import OrganizationCreate, OrganizationUpdate, InvitationCreate

class OrganizationService:
    def create_organization(self, db: Session, *, obj_in: OrganizationCreate, owner_id: UUID) -> Organization:
        # Check name uniqueness
        existing = organization_repository.get_by_name(db, name=obj_in.name)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Organization name already taken"
            )

        # Create organization
        db_obj = Organization(
            name=obj_in.name,
            logo=obj_in.logo,
            website=obj_in.website,
            industry=obj_in.industry,
            country=obj_in.country,
            timezone=obj_in.timezone or "UTC",
            language=obj_in.language or "en",
            owner_id=owner_id,
            status="active"
        )
        org = organization_repository.create(db, obj_in=db_obj)

        # 1. Add owner to members table
        member_obj = OrganizationMember(
            organization_id=org.id,
            user_id=owner_id,
            role_name="owner",
            status="active"
        )
        organization_member_repository.create(db, obj_in=member_obj)

        # 2. Seed a default "General" Workspace
        default_ws = Workspace(
            organization_id=org.id,
            name="General",
            description="Default workspace for team collaboration"
        )
        workspace_repository.create(db, obj_in=default_ws)

        # 3. Associate owner to workspace
        default_ws.members.append(db.get(User, owner_id))
        db.commit()

        # 4. Seed Free/Starter Subscription Plan
        free_plan = plan_repository.get_by_name(db, "Starter")
        if not free_plan:
            # Create a basic Starter plan if it doesn't exist
            free_plan = Plan(
                name="Starter",
                price=0.0,
                currency="USD",
                limit_documents=5,
                limit_chatbots=1,
                limit_storage_mb=100,
                limit_users=3,
                limit_messages=1000
            )
            plan_repository.create(db, obj_in=free_plan)
        
        sub = Subscription(
            organization_id=org.id,
            plan_id=free_plan.id,
            status="active",
            current_period_end=datetime.now(timezone.utc) + timedelta(days=365) # 1 year initial free period
        )
        subscription_repository.create(db, obj_in=sub)

        # 5. Initialize Usage Statistics
        usage = UsageStatistic(
            organization_id=org.id,
            workspace_id=default_ws.id,
            messages_count=0,
            storage_bytes=0,
            documents_count=0,
            api_calls_count=0,
            training_jobs_count=0,
            chatbots_count=0
        )
        usage_statistic_repository.create(db, obj_in=usage)

        return org

    def get_organization(self, db: Session, organization_id: UUID) -> Organization:
        org = organization_repository.get(db, organization_id)
        if not org:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Organization not found"
            )
        return org

    def update_organization(self, db: Session, *, organization_id: UUID, obj_in: OrganizationUpdate) -> Organization:
        org = self.get_organization(db, organization_id)
        update_data = obj_in.model_dump(exclude_unset=True)
        return organization_repository.update(db, db_obj=org, obj_in=update_data)

    def list_user_organizations(self, db: Session, user_id: UUID) -> List[Organization]:
        memberships = db.query(OrganizationMember).filter(OrganizationMember.user_id == user_id).all()
        return [m.organization for m in memberships if m.organization]

    def remove_organization(self, db: Session, organization_id: UUID) -> Organization:
        org = self.get_organization(db, organization_id)
        return organization_repository.remove(db, id=organization_id)

    # Membership Management
    def get_member(self, db: Session, organization_id: UUID, user_id: UUID) -> OrganizationMember:
        member = organization_member_repository.get_membership(db, organization_id, user_id)
        if not member:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Member not found in this organization"
            )
        return member

    def invite_member(self, db: Session, *, organization_id: UUID, invited_by_id: UUID, obj_in: InvitationCreate) -> Invitation:
        # Check if user already a member
        user_to_invite = db.query(User).filter(User.email == obj_in.email).first()
        if user_to_invite:
            existing_member = organization_member_repository.get_membership(db, organization_id, user_to_invite.id)
            if existing_member:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="User is already a member of this organization"
                )

        # Check for active pending invitation
        existing_invites = db.query(Invitation).filter(
            Invitation.organization_id == organization_id,
            Invitation.email == obj_in.email,
            Invitation.status == "pending",
            Invitation.expires_at > datetime.now(timezone.utc)
        ).all()
        if existing_invites:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Active invitation already exists for this email"
            )

        # Create invitation token
        token = secrets.token_urlsafe(32)
        invitation = Invitation(
            organization_id=organization_id,
            workspace_id=obj_in.workspace_id,
            email=obj_in.email,
            role_name=obj_in.role_name or "member",
            token=token,
            status="pending",
            invited_by_id=invited_by_id,
            expires_at=datetime.now(timezone.utc) + timedelta(days=7)
        )
        return invitation_repository.create(db, obj_in=invitation)

    def accept_invitation(self, db: Session, *, token: str, user_id: UUID) -> OrganizationMember:
        invite = invitation_repository.get_by_token(db, token)
        if not invite or invite.status != "pending":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or already processed invitation"
            )

        if invite.expires_at < datetime.now(timezone.utc):
            invite.status = "expired"
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invitation has expired"
            )

        user = db.get(User, user_id)
        if not user or user.email != invite.email:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invitation email does not match logged-in user email"
            )

        # Complete invitation
        invite.status = "accepted"
        member = OrganizationMember(
            organization_id=invite.organization_id,
            user_id=user_id,
            role_name=invite.role_name,
            status="active"
        )
        org_member = organization_member_repository.create(db, obj_in=member)

        # Add user to workspace if workspace invited to
        if invite.workspace_id:
            ws = workspace_repository.get(db, invite.workspace_id)
            if ws and ws.organization_id == invite.organization_id:
                ws.members.append(user)
                db.commit()

        db.commit()
        return org_member

    def remove_member(self, db: Session, organization_id: UUID, user_id: UUID) -> OrganizationMember:
        member = self.get_member(db, organization_id, user_id)
        if member.role_name == "owner":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot remove owner. Transfer ownership first."
            )
        return organization_member_repository.remove(db, id=member.id)

    def suspend_member(self, db: Session, organization_id: UUID, user_id: UUID) -> OrganizationMember:
        member = self.get_member(db, organization_id, user_id)
        if member.role_name == "owner":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot suspend the organization owner"
            )
        member.status = "suspended"
        db.commit()
        db.refresh(member)
        return member

    def transfer_ownership(self, db: Session, organization_id: UUID, current_owner_id: UUID, new_owner_id: UUID) -> Organization:
        org = self.get_organization(db, organization_id)
        if org.owner_id != current_owner_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the current owner can transfer ownership"
            )

        current_owner_member = self.get_member(db, organization_id, current_owner_id)
        new_owner_member = self.get_member(db, organization_id, new_owner_id)

        # Update org owner
        org.owner_id = new_owner_id
        
        # Update roles
        current_owner_member.role_name = "admin"
        new_owner_member.role_name = "owner"

        db.commit()
        db.refresh(org)
        return org

organization_service = OrganizationService()
