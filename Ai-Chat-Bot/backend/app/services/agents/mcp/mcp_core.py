from typing import Dict, Any, List, Optional
import uuid
from loguru import logger

class McpTool:
    def __init__(self, name: str, description: str, parameters: Dict[str, Any], required_permissions: List[str] = None):
        self.name = name
        self.description = description
        self.parameters = parameters
        self.required_permissions = required_permissions or []

class McpSession:
    def __init__(self, session_id: str, client_name: str, allowed_scopes: List[str]):
        self.session_id = session_id
        self.client_name = client_name
        self.allowed_scopes = allowed_scopes
        self.established_at = uuid.uuid4()

class McpEngine:
    def __init__(self):
        self.sessions: Dict[str, McpSession] = {}
        self.registered_mcp_tools: Dict[str, McpTool] = {}

        self.register_mcp_tool(McpTool(
            name="mcp_web_search",
            description="Allows searching the internet via Brave/Google API through MCP context sharing.",
            parameters={"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]},
            required_permissions=["mcp:search"]
        ))
        self.register_mcp_tool(McpTool(
            name="mcp_github_fetch",
            description="Allows pulling files and commits from authorized repositories through secure MCP session.",
            parameters={"type": "object", "properties": {"repo": {"type": "string"}, "file_path": {"type": "string"}}, "required": ["repo", "file_path"]},
            required_permissions=["mcp:github"]
        ))

    def register_mcp_tool(self, tool: McpTool):
        self.registered_mcp_tools[tool.name] = tool
        logger.info(f"Registered MCP tool: {tool.name}")

    def establish_session(self, client_name: str, requested_scopes: List[str]) -> Dict[str, Any]:
        session_id = str(uuid.uuid4())
        session = McpSession(
            session_id=session_id,
            client_name=client_name,
            allowed_scopes=requested_scopes
        )
        self.sessions[session_id] = session
        logger.info(f"Established MCP session {session_id} for client: {client_name}")
        return {
            "session_id": session_id,
            "status": "connected",
            "scopes": session.allowed_scopes
        }

    def discover_tools(self, session_id: str) -> List[Dict[str, Any]]:
        session = self.sessions.get(session_id)
        if not session:
            raise ValueError("Invalid or expired MCP session")

        discovered = []
        for tool in self.registered_mcp_tools.values():
            has_permission = True
            for req in tool.required_permissions:
                if req not in session.allowed_scopes:
                    has_permission = False
                    break
            
            if has_permission:
                discovered.append({
                    "name": tool.name,
                    "description": tool.description,
                    "parameters": tool.parameters
                })
        return discovered

    def close_session(self, session_id: str):
        if session_id in self.sessions:
            del self.sessions[session_id]
            logger.info(f"Closed MCP session {session_id}")

mcp_engine = McpEngine()
