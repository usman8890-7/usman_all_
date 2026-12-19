from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from app.models.models import Agent
from loguru import logger

AGENT_PRESETS = [
    {
        "name": "Customer Support Agent",
        "description": "Handles general customer inquiries, returns details from the knowledge base, and drafts outbound confirmation emails.",
        "role": "customer_support",
        "capabilities": ["General Q&A", "Customer Relations", "Email Dispatching"],
        "allowed_tools": ["knowledge_search", "email_sender"],
        "prompt_template": "You are a professional Customer Support Agent. Your goal is to answer users politely and accurately. Always search the knowledge base when answering user questions. User inquiry: {user_query}"
    },
    {
        "name": "Sales Agent",
        "description": "Helps qualify leads, creates sales pipeline opportunities in Salesforce/Hubspot CRM, and calculates pricing quotes.",
        "role": "sales",
        "capabilities": ["Lead Qualification", "Pipeline updates", "Pricing Calculation"],
        "allowed_tools": ["crm_connector", "calculator"],
        "prompt_template": "You are an energetic Sales Agent. Qualify the client's needs, log lead updates in the CRM tool, and perform math quotes calculations as requested. Query: {user_query}"
    },
    {
        "name": "Technical Support Agent",
        "description": "Deep-dives into server issues, reads error log files, and performs semantic code/doc index lookups.",
        "role": "technical_support",
        "capabilities": ["Log Analysis", "Troubleshooting", "File Inspections"],
        "allowed_tools": ["knowledge_search", "file_reader"],
        "prompt_template": "You are an analytical Technical Support Agent. Read files and search the technical knowledge base to diagnose errors. Details: {user_query}"
    },
    {
        "name": "HR Agent",
        "description": "Handles employee policies, vacation rules, onboarding FAQs, and returns documents.",
        "role": "hr",
        "capabilities": ["Policy Lookup", "Onboarding Help", "FAQ Answers"],
        "allowed_tools": ["knowledge_search"],
        "prompt_template": "You are a friendly HR Officer. Help employees query company policies from the knowledge base. Request: {user_query}"
    },
    {
        "name": "Finance Agent",
        "description": "Queries ERP database stock reports, checks transaction items, and evaluates budgets.",
        "role": "finance",
        "capabilities": ["ERP Queries", "Budget checks", "Stock levels"],
        "allowed_tools": ["erp_connector", "calculator"],
        "prompt_template": "You are a detail-oriented Finance Agent. Check stock levels or purchase orders in the ERP inventory tool and calculate financial values. Instruction: {user_query}"
    },
    {
        "name": "Research Agent",
        "description": "Performs external API calls, crawls external reference documentation, and compiles summaries.",
        "role": "research",
        "capabilities": ["Web Queries", "API Inspections", "Literature Synthesis"],
        "allowed_tools": ["knowledge_search", "rest_api_caller"],
        "prompt_template": "You are a diligent Research Agent. Perform REST API checks and search documentation to build structural summaries. Topic: {user_query}"
    },
    {
        "name": "Supervisor Agent",
        "description": "Roots goals, selects appropriate specialized agents, aggregates results, and enforces safety/quality reviews.",
        "role": "supervisor",
        "capabilities": ["Task routing", "Agent Selection", "Conflict Resolution", "Quality Control"],
        "allowed_tools": ["knowledge_search"],
        "prompt_template": "You are the Agent Supervisor. Coordinate the specialized team, route user goals to the correct agent, aggregate execution results, and perform quality checks. Task: {user_query}"
    }
]

class AgentRegistry:
    @staticmethod
    def seed_default_agents(db: Session, organization_id: str) -> List[Agent]:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)
        
        created = []
        for preset in AGENT_PRESETS:
            existing = db.query(Agent).filter(
                Agent.organization_id == organization_id,
                Agent.name == preset["name"]
            ).first()
            if not existing:
                agent = Agent(
                    organization_id=organization_id,
                    name=preset["name"],
                    description=preset["description"],
                    role=preset["role"],
                    capabilities=preset["capabilities"],
                    allowed_tools=preset["allowed_tools"],
                    prompt_template=preset["prompt_template"],
                    status="active",
                    version="1.0.0"
                )
                db.add(agent)
                created.append(agent)
        
        if created:
            db.commit()
            for c in created:
                db.refresh(c)
            logger.info(f"Seeded {len(created)} default agents for organization {organization_id}")
        return created

    @staticmethod
    def get_agent_by_role(db: Session, organization_id: str, role: str) -> Optional[Agent]:
        import uuid
        if isinstance(organization_id, str):
            organization_id = uuid.UUID(organization_id)

        agent = db.query(Agent).filter(
            Agent.organization_id == organization_id,
            Agent.role == role,
            Agent.status == "active"
        ).first()

        if agent:
            return agent

        for preset in AGENT_PRESETS:
            if preset["role"] == role:
                new_agent = Agent(
                    organization_id=organization_id,
                    name=preset["name"],
                    description=preset["description"],
                    role=preset["role"],
                    capabilities=preset["capabilities"],
                    allowed_tools=preset["allowed_tools"],
                    prompt_template=preset["prompt_template"],
                    status="active",
                    version="1.0.0"
                )
                db.add(new_agent)
                db.commit()
                db.refresh(new_agent)
                return new_agent
        return None

agent_registry = AgentRegistry()
