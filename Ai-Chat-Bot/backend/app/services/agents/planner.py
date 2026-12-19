from typing import Dict, Any, List, Optional
from loguru import logger

class TaskItem:
    def __init__(self, task_id: int, agent_role: str, description: str, depends_on: List[int] = None, tool: Optional[str] = None):
        self.task_id = task_id
        self.agent_role = agent_role
        self.description = description
        self.depends_on = depends_on or []
        self.tool = tool
        self.status = "pending"
        self.result = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "agent_role": self.agent_role,
            "description": self.description,
            "depends_on": self.depends_on,
            "tool": self.tool,
            "status": self.status,
            "result": self.result
        }

class ExecutionPlan:
    def __init__(self, goal: str, tasks: List[TaskItem]):
        self.goal = goal
        self.tasks = tasks
        self.status = "pending"

class TaskPlanner:
    @staticmethod
    def generate_plan(goal: str) -> ExecutionPlan:
        goal_lower = goal.lower()
        tasks = []

        if "calculate" in goal_lower or "math" in goal_lower or "budget" in goal_lower:
            tasks.append(TaskItem(
                task_id=1,
                agent_role="finance",
                description=f"Evaluate math quote/expression from goal: {goal}",
                tool="calculator"
            ))
        elif "database" in goal_lower or "sql" in goal_lower or "query" in goal_lower:
            tasks.append(TaskItem(
                task_id=1,
                agent_role="technical_support",
                description="Query local data reports securely.",
                tool="database_query"
            ))
        elif "log" in goal_lower or "file" in goal_lower or "read" in goal_lower:
            tasks.append(TaskItem(
                task_id=1,
                agent_role="technical_support",
                description="Read system files to inspect state details.",
                tool="file_reader"
            ))
        elif "lead" in goal_lower or "sales" in goal_lower or "crm" in goal_lower:
            tasks.append(TaskItem(
                task_id=1,
                agent_role="sales",
                description="Update Salesforce CRM log database.",
                tool="crm_connector"
            ))
        else:
            tasks.append(TaskItem(
                task_id=1,
                agent_role="customer_support",
                description="Perform semantic lookup on local articles database.",
                tool="knowledge_search"
            ))

        return ExecutionPlan(goal=goal, tasks=tasks)
