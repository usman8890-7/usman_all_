from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from uuid import UUID
from app.models.models import Customer, AuditLog, UsageStatistic, OrganizationMember, Subscription
from app.repositories.customer_repository import customer_repository
from app.repositories.billing_repository import subscription_repository, usage_statistic_repository

class DashboardService:
    def get_dashboard_overview(self, db: Session, organization_id: UUID) -> Dict[str, Any]:
        # Count Customers
        customers_count = db.query(Customer).filter(Customer.organization_id == organization_id).count()

        # Count Members
        members_count = db.query(OrganizationMember).filter(OrganizationMember.organization_id == organization_id).count()

        # Fetch Subscription and Usage Statistics
        sub = subscription_repository.get_by_org(db, organization_id)
        plan_name = sub.plan.name if sub and sub.plan else "Starter"
        limits = sub.plan if sub and sub.plan else None

        usage = usage_statistic_repository.get_by_org(db, organization_id)
        if not usage:
            usage = UsageStatistic(
                organization_id=organization_id,
                messages_count=0,
                storage_bytes=0,
                documents_count=0,
                api_calls_count=0,
                training_jobs_count=0,
                chatbots_count=0
            )

        storage_mb = usage.storage_bytes / (1024 * 1024)

        # Retrieve Recent Customers
        recent_customers = db.query(Customer).filter(
            Customer.organization_id == organization_id
        ).order_by(Customer.created_at.desc()).limit(5).all()

        # Retrieve Recent Activity
        recent_activity = db.query(AuditLog).order_by(
            AuditLog.created_at.desc()
        ).limit(5).all()

        return {
            "statistics": {
                "today_chats": usage.messages_count, # Mocking usage messages for today/weekly/monthly for dashboard display
                "weekly_chats": int(usage.messages_count * 1.5),
                "monthly_chats": int(usage.messages_count * 5.2),
                "active_users": members_count,
                "customers": customers_count,
                "documents": usage.documents_count,
                "knowledge_articles": usage.documents_count * 3, # Mocked ratio
                "training_jobs": usage.training_jobs_count
            },
            "usage": {
                "plan": plan_name,
                "messages": {
                    "used": usage.messages_count,
                    "limit": limits.limit_messages if limits else 1000,
                    "percentage": min(100.0, (usage.messages_count / (limits.limit_messages if limits else 1000)) * 100)
                },
                "chatbots": {
                    "used": usage.chatbots_count,
                    "limit": limits.limit_chatbots if limits else 1,
                    "percentage": min(100.0, (usage.chatbots_count / (limits.limit_chatbots if limits else 1)) * 100)
                },
                "documents": {
                    "used": usage.documents_count,
                    "limit": limits.limit_documents if limits else 5,
                    "percentage": min(100.0, (usage.documents_count / (limits.limit_documents if limits else 5)) * 100)
                },
                "storage_mb": {
                    "used": round(storage_mb, 2),
                    "limit": limits.limit_storage_mb if limits else 100,
                    "percentage": min(100.0, (storage_mb / (limits.limit_storage_mb if limits else 100)) * 100)
                }
            },
            "recent_customers": [
                {
                    "id": c.id,
                    "name": c.name or "Anonymous",
                    "email": c.email,
                    "country": c.country,
                    "source": c.source,
                    "last_seen": c.last_seen
                }
                for c in recent_customers
            ],
            "recent_activity": [
                {
                    "id": log.id,
                    "action": log.action,
                    "details": log.details,
                    "ip_address": log.ip_address,
                    "created_at": log.created_at
                }
                for log in recent_activity
            ]
        }

dashboard_service = DashboardService()
