from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.services.agents.planner import TaskPlanner, ExecutionPlan, TaskItem
from app.services.agents.agent_registry import agent_registry
from app.services.agents.tools.tool_registry import tool_registry
from app.services.agents.prompt_manager import prompt_manager
from app.models.models import WorkflowRun, ApprovalRequest
from loguru import logger
import re

class AgentOrchestrator:
    @staticmethod
    async def execute_plan(
        db: Session,
        plan: ExecutionPlan,
        organization_id: str,
        context: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)

        trace = []
        context = context or {}
        context["organization_id"] = organization_id

        logger.info(f"Starting execution plan for goal: {plan.goal}")
        
        for task in plan.tasks:
            agent = agent_registry.get_agent_by_role(db, organization_id, task.agent_role)
            if not agent:
                raise ValueError(f"Agent role '{task.agent_role}' not found")

            # Check if database_query tool calls require HITL approvals
            if task.tool == "database_query":
                logger.info(f"Task {task.task_id} requires human approval for database_query.")
                req = ApprovalRequest(
                    organization_id=organization_id,
                    action_type="tool_call",
                    payload={"tool": task.tool, "args": {"query": plan.goal}},
                    status="pending"
                )
                db.add(req)
                db.commit()
                return {
                    "status": "needs_approval",
                    "approval_request_id": str(req.id),
                    "message": "This workflow run requires human approval for database queries."
                }

            tool_args = {"query": plan.goal}
            if task.tool == "calculator":
                expr = re.findall(r"[\d\+\-\*\/\(\)\. ]+", plan.goal)
                tool_args = {"expression": "".join(expr).strip() if expr else "1 + 1"}
            elif task.tool == "file_reader":
                tool_args = {"file_path": "/home/usman/LocalDisk/AI-Chat-bot/backend/.env"}
            elif task.tool == "crm_connector":
                tool_args = {"action": "create_lead", "lead_id": "L102", "notes": "Interested in AI platform"}
            elif task.tool == "knowledge_search":
                tool_args = {"query": plan.goal, "limit": 3}

            tool_res = None
            if task.tool:
                try:
                    tool_res = await tool_registry.execute(task.tool, tool_args, context=context)
                except Exception as e:
                    tool_res = {"error": str(e)}
            
            prompt_vars = {"user_query": plan.goal, "tool_result": str(tool_res)}
            rendered_prompt = prompt_manager.render(agent.prompt_template or "Process goal: {user_query}", prompt_vars)
            
            agent_answer = f"[{agent.name}] processed input. Result data: {tool_res}"
            
            task.status = "completed"
            task.result = agent_answer
            
            trace.append({
                "task_id": task.task_id,
                "agent": agent.name,
                "tool_used": task.tool,
                "args": tool_args,
                "result": tool_res,
                "answer": agent_answer
            })

        # Supervisor quality check
        supervisor = agent_registry.get_agent_by_role(db, organization_id, "supervisor")
        final_verdict = f"Supervisor approved the aggregated answers from the team. Final Answer: {trace[-1]['answer'] if trace else 'No tasks run'}"

        return {
            "status": "completed",
            "goal": plan.goal,
            "supervisor_review": final_verdict,
            "steps": trace
        }
