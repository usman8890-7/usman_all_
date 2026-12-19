from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from uuid import UUID
from pydantic import BaseModel

from app.core.database import get_db
from app.dependencies.auth import get_current_org_membership
from app.models.models import OrganizationMember, Agent, AgentTool, Workflow, WorkflowRun, SyncFeedback, EvaluationLog, ApprovalRequest, PromptTemplate

from app.services.agents.agent_registry import agent_registry
from app.services.agents.tools.tool_registry import tool_registry
from app.services.agents.prompt_manager import prompt_manager
from app.services.agents.guardrails import guardrails_service
from app.services.agents.evaluation import evaluation_engine
from app.services.agents.approvals import approval_service
from app.services.agents.feedback_processor import feedback_processor
from app.services.agents.mcp.mcp_core import mcp_engine
from app.services.agents.planner import TaskPlanner
from app.services.agents.orchestrator import AgentOrchestrator

router = APIRouter()

# ==========================================
# Pydantic Schemas
# ==========================================

class AgentCreateSchema(BaseModel):
    name: str
    description: Optional[str] = None
    role: str
    capabilities: List[str] = []
    allowed_tools: List[str] = []
    prompt_template: Optional[str] = None
    memory_config: Dict[str, Any] = {}
    permissions: Dict[str, Any] = {}

class AgentOutSchema(BaseModel):
    id: UUID
    name: str
    description: Optional[str]
    role: str
    capabilities: List[str]
    allowed_tools: List[str]
    prompt_template: Optional[str]
    status: str
    version: str

    class Config:
        from_attributes = True

class WorkflowCreateSchema(BaseModel):
    name: str
    description: Optional[str] = None
    definition: Dict[str, Any] = {}

class WorkflowOutSchema(BaseModel):
    id: UUID
    name: str
    description: Optional[str]
    definition: Dict[str, Any]
    status: str

    class Config:
        from_attributes = True

class PromptCreateSchema(BaseModel):
    name: str
    scope: str
    template: str
    workspace_id: Optional[UUID] = None

class FeedbackCreateSchema(BaseModel):
    message_id: Optional[UUID] = None
    rating_type: str
    score: Optional[int] = None
    correction: Optional[str] = None
    comment: Optional[str] = None
    category: Optional[str] = None

class FeedbackOutSchema(BaseModel):
    id: UUID
    organization_id: UUID
    message_id: Optional[UUID] = None
    rating_type: str
    score: Optional[int] = None
    correction: Optional[str] = None
    comment: Optional[str] = None
    category: Optional[str] = None
    status: str

    class Config:
        from_attributes = True

class EvaluationLogOutSchema(BaseModel):
    id: UUID
    organization_id: UUID
    message_id: Optional[UUID] = None
    groundedness: float
    relevance: float
    completeness: float
    accuracy: float
    citation_quality: float
    confidence_score: float
    latency_ms: int
    evaluator: str

    class Config:
        from_attributes = True

class ApprovalReviewSchema(BaseModel):
    approved: bool
    comment: Optional[str] = None

class GoalExecutionSchema(BaseModel):
    goal: str

# ==========================================
# AGENTS ENDPOINTS
# ==========================================

@router.get("/agents", response_model=List[AgentOutSchema])
def list_agents(
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    agent_registry.seed_default_agents(db, str(membership.organization_id))
    return db.query(Agent).filter(Agent.organization_id == membership.organization_id).all()

@router.post("/agents", response_model=AgentOutSchema)
def create_agent(
    payload: AgentCreateSchema,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    agent = Agent(
        organization_id=membership.organization_id,
        name=payload.name,
        description=payload.description,
        role=payload.role,
        capabilities=payload.capabilities,
        allowed_tools=payload.allowed_tools,
        prompt_template=payload.prompt_template,
        memory_config=payload.memory_config,
        permissions=payload.permissions
    )
    db.add(agent)
    db.commit()
    db.refresh(agent)
    return agent

@router.delete("/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_agent(
    agent_id: UUID,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    agent = db.query(Agent).filter(Agent.id == agent_id, Agent.organization_id == membership.organization_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    db.delete(agent)
    db.commit()

# ==========================================
# WORKFLOWS ENDPOINTS
# ==========================================

@router.get("/workflows", response_model=List[WorkflowOutSchema])
def list_workflows(
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(Workflow).filter(Workflow.organization_id == membership.organization_id).all()

@router.post("/workflows", response_model=WorkflowOutSchema)
def create_workflow(
    payload: WorkflowCreateSchema,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    workflow = Workflow(
        organization_id=membership.organization_id,
        name=payload.name,
        description=payload.description,
        definition=payload.definition
    )
    db.add(workflow)
    db.commit()
    db.refresh(workflow)
    return workflow

@router.post("/workflows/run")
async def run_goal_workflow(
    payload: GoalExecutionSchema,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    valid, msg = guardrails_service.validate_input(payload.goal)
    if not valid:
        raise HTTPException(status_code=400, detail=msg)

    plan = TaskPlanner.generate_plan(payload.goal)
    
    import time
    start_time = time.time()
    result = await AgentOrchestrator.execute_plan(db, plan, str(membership.organization_id))
    latency_ms = int((time.time() - start_time) * 1000)

    if result.get("status") == "completed":
        final_answer = result.get("supervisor_review", "")
        valid_out, out_msg = guardrails_service.validate_output(final_answer)
        if not valid_out:
            raise HTTPException(status_code=400, detail=out_msg)

        evaluation_engine.evaluate_response(
            db=db,
            organization_id=str(membership.organization_id),
            message_id=None,
            query=payload.goal,
            response=final_answer,
            latency_ms=latency_ms
        )

    return result

# ==========================================
# TOOLS ENDPOINTS
# ==========================================

@router.get("/tools")
def list_registered_tools(
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return tool_registry.list_tools()

# ==========================================
# PROMPTS ENDPOINTS
# ==========================================

@router.get("/prompts/templates")
def list_prompt_templates(
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(PromptTemplate).filter(PromptTemplate.organization_id == membership.organization_id).all()

@router.post("/prompts/templates")
def save_prompt(
    payload: PromptCreateSchema,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return prompt_manager.save_template(
        db=db,
        organization_id=str(membership.organization_id),
        name=payload.name,
        scope=payload.scope,
        template=payload.template,
        workspace_id=payload.workspace_id
    )

# ==========================================
# FEEDBACK ENDPOINTS
# ==========================================

@router.get("/feedback", response_model=List[FeedbackOutSchema])
def list_feedback(
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(SyncFeedback).filter(SyncFeedback.organization_id == membership.organization_id).all()

@router.post("/feedback", response_model=FeedbackOutSchema)
def submit_feedback(
    payload: FeedbackCreateSchema,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return feedback_processor.process_feedback(
        db=db,
        organization_id=str(membership.organization_id),
        message_id=payload.message_id,
        rating_type=payload.rating_type,
        score=payload.score,
        correction=payload.correction,
        comment=payload.comment,
        category=payload.category
    )

# ==========================================
# EVALUATION ENDPOINTS
# ==========================================

@router.get("/evaluation", response_model=List[EvaluationLogOutSchema])
def get_evaluation_logs(
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(EvaluationLog).filter(EvaluationLog.organization_id == membership.organization_id).all()

# ==========================================
# HITL TASKS/APPROVALS ENDPOINTS
# ==========================================

@router.get("/tasks/approvals")
def get_pending_approvals(
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return db.query(ApprovalRequest).filter(
        ApprovalRequest.organization_id == membership.organization_id,
        ApprovalRequest.status == "pending"
    ).all()

@router.post("/tasks/approvals/{request_id}/review")
def review_approval(
    request_id: UUID,
    payload: ApprovalReviewSchema,
    db: Session = Depends(get_db),
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    req = approval_service.review_request(
        db=db,
        request_id=str(request_id),
        reviewer_member_id=str(membership.id),
        approved=payload.approved,
        comment=payload.comment
    )
    if not req:
        raise HTTPException(status_code=404, detail="Approval request not found")
    return req

# ==========================================
# MCP ENDPOINTS
# ==========================================

class McpHandshakeSchema(BaseModel):
    client_name: str
    scopes: List[str]

@router.post("/mcp/session")
def establish_mcp_session(
    payload: McpHandshakeSchema,
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    return mcp_engine.establish_session(payload.client_name, payload.scopes)

@router.get("/mcp/session/{session_id}/tools")
def discover_mcp_tools(
    session_id: str,
    membership: OrganizationMember = Depends(get_current_org_membership)
):
    try:
        return mcp_engine.discover_tools(session_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
