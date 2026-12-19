from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.models.models import PromptTemplate
from loguru import logger
import re

class PromptManager:
    @staticmethod
    def get_template(
        db: Session,
        organization_id: str,
        name: str,
        scope: str = "agent",
        workspace_id: Optional[str] = None
    ) -> Optional[PromptTemplate]:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)
        if isinstance(workspace_id, str):
            workspace_id = uuid.UUID(workspace_id)

        query = db.query(PromptTemplate).filter(
            PromptTemplate.organization_id == organization_id,
            PromptTemplate.name == name,
            PromptTemplate.scope == scope,
            PromptTemplate.is_active == True
        )
        if workspace_id:
            query = query.filter(PromptTemplate.workspace_id == workspace_id)
        
        return query.order_by(PromptTemplate.version.desc()).first()

    @staticmethod
    def save_template(
        db: Session,
        organization_id: str,
        name: str,
        scope: str,
        template: str,
        workspace_id: Optional[str] = None
    ) -> PromptTemplate:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)
        if isinstance(workspace_id, str):
            workspace_id = uuid.UUID(workspace_id)

        variables = list(set(re.findall(r"\{([a-zA-Z0-9_]+)\}", template)))

        # Find existing templates to increment version
        existing = db.query(PromptTemplate).filter(
            PromptTemplate.organization_id == organization_id,
            PromptTemplate.name == name,
            PromptTemplate.scope == scope
        )
        if workspace_id:
            existing = existing.filter(PromptTemplate.workspace_id == workspace_id)
        
        latest = existing.order_by(PromptTemplate.version.desc()).first()
        new_version = (latest.version + 1) if latest else 1

        if latest:
            existing.filter(PromptTemplate.is_active == True).update({"is_active": False})

        new_tmpl = PromptTemplate(
            organization_id=organization_id,
            workspace_id=workspace_id,
            name=name,
            scope=scope,
            template=template,
            variables=variables,
            version=new_version,
            is_active=True
        )
        db.add(new_tmpl)
        db.commit()
        db.refresh(new_tmpl)
        logger.info(f"Saved prompt template '{name}' (v{new_version}) under scope '{scope}'")
        return new_tmpl

    @staticmethod
    def render(template_str: str, variables: Dict[str, Any]) -> str:
        def replace(match):
            key = match.group(1)
            return str(variables.get(key, match.group(0)))
        
        return re.sub(r"\{([a-zA-Z0-9_]+)\}", replace, template_str)

prompt_manager = PromptManager()
