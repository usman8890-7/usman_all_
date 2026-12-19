from fastapi import APIRouter, Depends
from typing import Dict
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember
from app.services.ai_engine.prompting import PromptBuilder

router = APIRouter()


@router.get("/", response_model=Dict[str, str])
def list_preset_prompts(
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    """
    Lists all pre-configured system prompt templates.
    """
    return PromptBuilder.get_preset_templates()
