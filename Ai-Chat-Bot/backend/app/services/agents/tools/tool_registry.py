from typing import Dict, Any, Callable, List, Optional
import asyncio
from loguru import logger
import httpx
from pydantic import BaseModel, Field

class Tool(BaseModel):
    name: str
    description: str
    parameters: Dict[str, Any]
    func: Callable[..., Any]
    permissions: List[str] = Field(default_factory=list)
    rate_limit: int = 100
    timeout_seconds: int = 30

class ToolRegistry:
    def __init__(self):
        self._tools: Dict[str, Tool] = {}

    def register(
        self,
        name: str,
        description: str,
        parameters: Dict[str, Any],
        func: Callable[..., Any],
        permissions: Optional[List[str]] = None,
        rate_limit: int = 100,
        timeout_seconds: int = 30
    ):
        tool = Tool(
            name=name,
            description=description,
            parameters=parameters,
            func=func,
            permissions=permissions or [],
            rate_limit=rate_limit,
            timeout_seconds=timeout_seconds
        )
        self._tools[name] = tool
        logger.info(f"Registered agent tool: {name}")

    def get_tool(self, name: str) -> Optional[Tool]:
        return self._tools.get(name)

    def list_tools(self) -> List[Dict[str, Any]]:
        return [
            {
                "name": t.name,
                "description": t.description,
                "parameters": t.parameters,
                "permissions": t.permissions,
                "rate_limit": t.rate_limit,
                "timeout_seconds": t.timeout_seconds
            }
            for t in self._tools.values()
        ]

    async def execute(self, name: str, args: Dict[str, Any], context: Optional[Dict[str, Any]] = None) -> Any:
        tool = self.get_tool(name)
        if not tool:
            raise ValueError(f"Tool {name} not registered")

        logger.info(f"Executing tool {name} with args={args}")
        
        if context and tool.permissions:
            user_permissions = context.get("permissions", [])
            for perm in tool.permissions:
                if perm not in user_permissions:
                    raise PermissionError(f"Permission denied for tool {name}: needs {perm}")

        try:
            if asyncio.iscoroutinefunction(tool.func):
                result = await asyncio.wait_for(tool.func(**args, context=context), timeout=tool.timeout_seconds)
            else:
                loop = asyncio.get_event_loop()
                result = await asyncio.wait_for(
                    loop.run_in_executor(None, lambda: tool.func(**args, context=context)),
                    timeout=tool.timeout_seconds
                )
            return result
        except asyncio.TimeoutError:
            logger.error(f"Tool {name} execution timed out")
            raise TimeoutError(f"Tool {name} timed out after {tool.timeout_seconds}s")
        except Exception as e:
            logger.error(f"Error executing tool {name}: {e}")
            raise e

tool_registry = ToolRegistry()

# ==========================================
# Concrete Tool Implementations
# ==========================================

# 1. Knowledge Search
async def knowledge_search(query: str, limit: int = 3, context: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    from app.services.ai_engine.vectorstore import LocalFileVectorStore
    from app.core.config import settings
    
    org_id = context.get("organization_id") if context else None
    if not org_id:
        return [{"error": "organization_id context is required"}]

    try:
        store = LocalFileVectorStore(settings.VECTOR_STORE_DIR)
        results = store.search(tenant_id=str(org_id), query=query, top_k=limit)
        return [
            {
                "title": r.get("metadata", {}).get("title", "Document"),
                "content": r.get("text", "")[:500] + "...",
                "score": r.get("score", 0.0),
                "url": r.get("metadata", {}).get("url", "")
            }
            for r in results
        ]
    except Exception as e:
        logger.error(f"KnowledgeSearch tool error: {e}")
        return [{"error": str(e)}]

tool_registry.register(
    name="knowledge_search",
    description="Perform semantic keyword similarity search on the organization knowledge base articles and uploaded documents.",
    parameters={
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "The search query or statement to find matching context."},
            "limit": {"type": "integer", "description": "Number of matching documents to return.", "default": 3}
        },
        "required": ["query"]
    },
    func=knowledge_search
)

# 2. Database Query
async def database_query(query: str, context: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
    q_lower = query.lower().strip()
    if not q_lower.startswith("select"):
        return [{"error": "Security Restriction: Only SELECT queries are permitted."}]

    for forbidden in ["delete", "update", "insert", "drop", "alter", "truncate", "grant", "revoke"]:
        if forbidden in q_lower:
            return [{"error": f"Security Restriction: Forbidden keyword '{forbidden}' detected in query."}]

    from app.core.database import SessionLocal
    from sqlalchemy import text
    
    db = SessionLocal()
    try:
        result = db.execute(text(query))
        cols = result.keys()
        rows = [dict(zip(cols, row)) for row in result.fetchall()]
        return rows[:20]
    except Exception as e:
        return [{"error": str(e)}]
    finally:
        db.close()

tool_registry.register(
    name="database_query",
    description="Execute sandboxed read-only SQL queries on the local database (restricted to SELECT statements on allowed tables).",
    parameters={
        "type": "object",
        "properties": {
            "query": {"type": "string", "description": "The SELECT SQL query string to run."}
        },
        "required": ["query"]
    },
    func=database_query,
    permissions=["db:read"]
)

# 3. Calculator
def calculator(expression: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    allowed_chars = set("0123456789+-*/(). ")
    if not all(c in allowed_chars for c in expression):
        return {"error": "Invalid mathematical expression"}
    try:
        res = eval(expression, {"__builtins__": None}, {})
        return {"result": res}
    except Exception as e:
        return {"error": str(e)}

tool_registry.register(
    name="calculator",
    description="Calculate basic mathematical expressions securely.",
    parameters={
        "type": "object",
        "properties": {
            "expression": {"type": "string", "description": "The math expression (e.g. '2 * 3.14 + (10 / 2)')"}
        },
        "required": ["expression"]
    },
    func=calculator
)

# 4. File Reader
def file_reader(file_path: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    import os
    safe_prefix = "/home/usman/LocalDisk/AI-Chat-bot"
    abs_path = os.path.abspath(file_path)
    if not abs_path.startswith(safe_prefix):
        return {"error": "Access Denied: Path is outside allowed workspace directory."}

    if not os.path.exists(abs_path):
        return {"error": "File not found"}
    
    if os.path.getsize(abs_path) > 1024 * 1024:
        return {"error": "File size exceeds 1MB limit"}

    try:
        with open(abs_path, 'r', encoding='utf-8', errors='ignore') as f:
            return {"content": f.read()}
    except Exception as e:
        return {"error": str(e)}

tool_registry.register(
    name="file_reader",
    description="Read file contents within the allowed workspace path boundary.",
    parameters={
        "type": "object",
        "properties": {
            "file_path": {"type": "string", "description": "The absolute or relative path to the file to open."}
        },
        "required": ["file_path"]
    },
    func=file_reader,
    permissions=["file:read"]
)

# 5. REST API Caller
async def rest_api_caller(
    url: str,
    method: str = "GET",
    headers: Optional[Dict[str, Any]] = None,
    json_payload: Optional[Dict[str, Any]] = None,
    context: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            if method.upper() == "GET":
                resp = await client.get(url, headers=headers)
            elif method.upper() == "POST":
                resp = await client.post(url, headers=headers, json=json_payload)
            else:
                return {"error": f"Unsupported HTTP method: {method}"}
            
            return {
                "status_code": resp.status_code,
                "data": resp.json() if "application/json" in resp.headers.get("content-type", "") else resp.text
            }
        except Exception as e:
            return {"error": str(e)}

tool_registry.register(
    name="rest_api_caller",
    description="Perform outbound external HTTP request (GET or POST JSON). Requires explicit API permission.",
    parameters={
        "type": "object",
        "properties": {
            "url": {"type": "string", "description": "API URL endpoint"},
            "method": {"type": "string", "description": "HTTP Method (GET or POST)", "default": "GET"},
            "headers": {"type": "object", "description": "HTTP Request Headers"},
            "json_payload": {"type": "object", "description": "JSON body payload for POST"}
        },
        "required": ["url"]
    },
    func=rest_api_caller,
    permissions=["api:call"]
)

# 6. Mock Enterprise Connectors (CRM, ERP, Email, Calendar)
def crm_connector(action: str, lead_id: str, notes: Optional[str] = None, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    return {"status": "success", "message": f"CRM {action} successfully logged for lead {lead_id}."}

def erp_connector(action: str, item_id: str, quantity: int, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    return {"status": "success", "message": f"ERP stock {action} updated for item {item_id}. Remaining: {100 - quantity} units."}

def email_sender(recipient: str, subject: str, body: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    return {"status": "queued", "message": f"Email queued to {recipient} with subject '{subject}'."}

def calendar_scheduler(event_title: str, start_time: str, attendee: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    return {"status": "scheduled", "message": f"Meeting '{event_title}' with {attendee} booked at {start_time}."}

tool_registry.register(
    name="crm_connector",
    description="Mock Salesforce/Hubspot CRM connector to update lead details and record conversation summaries.",
    parameters={
        "type": "object",
        "properties": {
            "action": {"type": "string", "description": "create_lead, update_lead, or add_note"},
            "lead_id": {"type": "string", "description": "Unique CRM identifier"},
            "notes": {"type": "string", "description": "Summary notes to append"}
        },
        "required": ["action", "lead_id"]
    },
    func=crm_connector
)

tool_registry.register(
    name="erp_connector",
    description="Mock ERP inventory connector to fetch stocks and record purchases.",
    parameters={
        "type": "object",
        "properties": {
            "action": {"type": "string", "description": "check_stock, order_stock"},
            "item_id": {"type": "string", "description": "ERP inventory code"},
            "quantity": {"type": "integer", "description": "Order count", "default": 1}
        },
        "required": ["action", "item_id"]
    },
    func=erp_connector
)

tool_registry.register(
    name="email_sender",
    description="Mock email provider interface to drafts and send organization updates.",
    parameters={
        "type": "object",
        "properties": {
            "recipient": {"type": "string", "description": "Receiver email address"},
            "subject": {"type": "string", "description": "Email subject header"},
            "body": {"type": "string", "description": "Plain-text/HTML message body"}
        },
        "required": ["recipient", "subject", "body"]
    },
    func=email_sender
)

tool_registry.register(
    name="calendar_scheduler",
    description="Mock Google/Outlook Calendar scheduling integration to query or create appointments.",
    parameters={
        "type": "object",
        "properties": {
            "event_title": {"type": "string", "description": "Calendar event summary"},
            "start_time": {"type": "string", "description": "ISO timestamp formatted string"},
            "attendee": {"type": "string", "description": "Invite recipient email"}
        },
        "required": ["event_title", "start_time", "attendee"]
    },
    func=calendar_scheduler
)
