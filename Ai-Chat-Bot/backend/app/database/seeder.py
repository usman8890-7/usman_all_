from sqlalchemy.orm import Session
from app.models.models import Role, Permission, User
from app.core.security import get_password_hash
from app.core.config import settings

def seed_db(db: Session) -> None:
    # 1. Create Permissions
    permissions_list = [
        ("create", "Create resources"),
        ("read", "Read resources"),
        ("update", "Update resources"),
        ("delete", "Delete resources"),
        ("manage_users", "Create, edit, delete users and adjust roles"),
        ("manage_billing", "Configure billing, subscriptions, invoices"),
        ("manage_ai", "Configure AI models, templates, hyperparameters"),
        ("manage_knowledge_base", "Edit knowledge base articles"),
        ("manage_documents", "Ingest and process documents"),
        ("manage_settings", "Adjust system configurations and credentials")
    ]
    
    db_perms = {}
    for name, desc in permissions_list:
        perm = db.query(Permission).filter(Permission.name == name).first()
        if not perm:
            perm = Permission(name=name, description=desc)
            db.add(perm)
            db.commit()
            db.refresh(perm)
        db_perms[name] = perm

    # 2. Create Roles
    roles_definitions = {
        "super_admin": list(db_perms.values()),
        "admin": [
            db_perms["manage_users"], db_perms["manage_billing"], db_perms["manage_knowledge_base"],
            db_perms["manage_documents"], db_perms["manage_settings"], db_perms["create"],
            db_perms["read"], db_perms["update"], db_perms["delete"]
        ],
        "manager": [
            db_perms["manage_knowledge_base"], db_perms["manage_documents"],
            db_perms["create"], db_perms["read"], db_perms["update"], db_perms["delete"]
        ],
        "support_agent": [
            db_perms["create"], db_perms["read"], db_perms["update"], db_perms["delete"]
        ],
        "user": [
            db_perms["read"]
        ]
    }
    
    db_roles = {}
    for role_name, perms in roles_definitions.items():
        role = db.query(Role).filter(Role.name == role_name).first()
        if not role:
            role = Role(name=role_name, description=f"{role_name.capitalize()} role", permissions=perms)
            db.add(role)
            db.commit()
            db.refresh(role)
        else:
            role.permissions = perms
            db.commit()
        db_roles[role_name] = role

    # 3. Create Super Admin User
    superadmin_email = settings.FIRST_SUPERADMIN_EMAIL
    super_admin = db.query(User).filter(User.email == superadmin_email).first()
    if not super_admin:
        super_admin = User(
            first_name="Super",
            last_name="Admin",
            email=superadmin_email,
            password_hash=get_password_hash(settings.FIRST_SUPERADMIN_PASSWORD),
            role_id=db_roles["super_admin"].id,
            status="active",
            email_verified=True,
            is_active=True,
            is_deleted=False
        )
        db.add(super_admin)
        db.commit()
