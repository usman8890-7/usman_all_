from typing import Optional, List
from sqlalchemy.orm import Session
from app.repositories.base import BaseRepository
from app.models.models import Organization, OrganizationMember, Invitation

class OrganizationRepository(BaseRepository[Organization]):
    def __init__(self):
        super().__init__(Organization)

    def get_by_name(self, db: Session, name: str) -> Optional[Organization]:
        return db.query(Organization).filter(Organization.name == name).first()

    def get_by_owner(self, db: Session, owner_id: str) -> List[Organization]:
        return db.query(Organization).filter(Organization.owner_id == owner_id).all()

class OrganizationMemberRepository(BaseRepository[OrganizationMember]):
    def __init__(self):
        super().__init__(OrganizationMember)

    def get_membership(self, db: Session, organization_id: str, user_id: str) -> Optional[OrganizationMember]:
        return db.query(OrganizationMember).filter(
            OrganizationMember.organization_id == organization_id,
            OrganizationMember.user_id == user_id
        ).first()

    def get_members(self, db: Session, organization_id: str) -> List[OrganizationMember]:
        return db.query(OrganizationMember).filter(OrganizationMember.organization_id == organization_id).all()

class InvitationRepository(BaseRepository[Invitation]):
    def __init__(self):
        super().__init__(Invitation)

    def get_by_token(self, db: Session, token: str) -> Optional[Invitation]:
        return db.query(Invitation).filter(Invitation.token == token).first()

    def get_pending_by_email(self, db: Session, email: str) -> List[Invitation]:
        return db.query(Invitation).filter(
            Invitation.email == email,
            Invitation.status == "pending"
        ).all()

organization_repository = OrganizationRepository()
organization_member_repository = OrganizationMemberRepository()
invitation_repository = InvitationRepository()
