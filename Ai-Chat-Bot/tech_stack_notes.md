# Technical Build Notes: Enterprise AI Chatbot Platform

This document outlines all components, libraries, frameworks, and deployment utilities used to build the Enterprise AI Chatbot Platform, mapping directly to the **Comprehensive Tech Stack** architectural layers.

---

## 1. Frontend Portal
* **Framework:** Next.js 15 (React 19)
* **Language:** TypeScript
* **State Management:** Redux Toolkit (RTK) & React Context API
* **Styling:** Tailwind CSS (configured in `postcss.config.mjs` and `next.config.ts`)
* **Key Components & Layouts:**
  * **Dashboard Layout (`/app/dashboard/layout.tsx`):** Navigation sidebar, active session controls, and profile displays.
  * **Chat Console (`/app/dashboard/chats`):** WebSockets connection to stream LLM replies token-by-token, displaying citations, typing indicators, and support model selectors.
  * **Livechat Queue (`/app/dashboard/livechat`):** Workspace console for human agents to review escalated sessions, assign tasks, and chat with customers.
  * **Knowledge Center (`/app/dashboard/knowledge`):** Markdown editor for FAQ articles, category-trees, and tag associations.
  * **Documents Uploader (`/app/dashboard/documents`):** Drag-and-drop interface for uploading raw text, PDF, and Word docs.
  * **Crawler Configs (`/app/dashboard/crawler`):** Scheduler configuration view for periodic website crawling.
  * **Agent Builder (`/app/dashboard/agents`):** Admin portal for customizing assistant prompt templates, registering tools, and reviewing pending approvals.

---

## 2. Backend API Engine
* **Framework:** FastAPI (Python 3.13+)
* **Server Gateway:** Uvicorn (ASGI server)
* **Core Libraries & Infrastructure:**
  * **Asynchronous Routing:** Heavy use of `async def` and `await` routes to support parallel WebSocket connections and crawler executions.
  * **CORS Middleware:** Enabled in `app/main.py` to securely permit frontend access from specific domains.
  * **Dependency Injection:** Utilized for authentication checks, RBAC verification, DB sessions, and active organization validation.
  * **Authentication:** JWT (JSON Web Tokens) with HMAC-SHA256 signature verification.
    * Access tokens are short-lived (e.g. 15 minutes).
    * Refresh tokens are stored securely to automate renewal.
    * Logout actions push active tokens to Redis to prevent replay attacks.

---

## 3. Database Core & Migrations
* **Engine:** PostgreSQL
* **ORM (Object Relational Mapper):** SQLAlchemy 2.0 (using asynchronous engine/session sessions)
* **Migrations Manager:** Alembic
* **Key Schema & Database Models (`app/models/models.py`):**
  * **Multi-Tenant Entities:** `Organization` (tenant boundaries), `Workspace` (isolated departments/projects).
  * **Identity Management:** `User`, `Role` (seeded hierarchies like Superadmin, Admin, Agent, Manager, Customer), and `Permission`.
  * **Channels & Communication:** `Channel` (Telegram bot credentials, Webhooks), `Contact` (external user identities), `Conversation` (chat logs), and `Message` (individual dialogs).
  * **Data & Crawling:** `CrawlerConfiguration` (crawl rules), `Document` (uploaded files details), `KnowledgeArticle` (FAQs and document text chunks).
  * **Integrations:** `WebhookConfiguration` (external push URLs), `APIKey` (revokable integration tokens).
  * **Billing & Analytics:** `Plan` (tiers), `Subscription` (active user subscriptions), and `Invoice`.

---

## 4. Cache & Broker
* **Engine:** Redis
* **Client Driver:** `asyncio-redis` / `redis-py`
* **Operational Usage:**
  * **Token Blacklisting:** Maintains lists of revoked JWT access tokens.
  * **Session Storage:** Fast read/write storage for active WebSockets, user typing states, and temporary variables.
  * **Rate Limiting:** Protects key endpoints (like `/api/v1/auth/login`) from brute-force attempts.
  * **Locking Mechanisms:** Ensures that only one instance of a specific crawler runs at a time.

---

## 5. Vector Store & RAG Engine
* **Vector Extension:** `pgvector` inside PostgreSQL (or isolated vector indexes)
* **Core RAG Abstractions (`app/services/ai_engine/`):**
  * **File Parser Service:** Plaintext extraction from PDF, Word documents, HTML dumps, and text files.
  * **Chunking Service:** Content-aware boundary detection (using size limits and overlap thresholds).
  * **Embeddings Service:** Generation of dense float arrays using local embedding models or external APIs.
  * **Retriever (VectorStore):** Cosine distance search using metadata filters mapped to the active Organization ID.
  * **Reranker (MMR):** Maximal Marginal Relevance to ensure diversity in retrieved contexts.
  * **Citations Engine:** Text alignment processor to map LLM tokens back to original source file lines.

---

## 6. LLM Orchestration & Agents
* **Models Runner:** Ollama (running `Llama 3.1:latest` or `Qwen2.5`) / OpenAI SDK
* **Agentic Capabilities (`app/services/agents/`):**
  * **Planner & Orchestrator:** Break down customer goals into executable steps.
  * **Tools Registry:** Extensible modules (like calculators, search connectors, database executors).
  * **Model Context Protocol (MCP):** Connects external tools safely using connection sessions.
  * **Human-in-the-Loop (HITL) Queue:** Blocks and requests admin authorization before performing destructive actions (like running custom SQL scripts).
  * **Input/Output Guardrails:** Prompt injection detection on queries; PII redaction (masking SSNs, phones, and email lists) on output.

---

## 7. Observability & Operations
* **Metrics Ingestion:** Prometheus metrics exporter
* **Endpoint Exporter:** `/api/v1/metrics` in OpenMetrics text format.
* **Logging Library:** Loguru (structured logging with JSON format output, rotation rules, and retention).
* **System Status:** `/api/v1/system/status` returning cpu, memory, database pool size, and thread logs.
* **Maintenance Switch:** Toggle `/api/v1/admin/maintenance` returning 503 while allowing superadmin actions.
* **Backup Module:** Automates PG database dumps and file mount replication.

---

## 8. Infrastructure & CI/CD Deployment
* **Containerization:** `deployment/Dockerfile.frontend`, `deployment/Dockerfile.backend`, and `deployment/docker-compose.prod.yml`.
* **Orchestration:** Kubernetes configs (services, deployments, PVCs) under `deployment/kubernetes/` and Helm Charts under `deployment/helm/`.
* **Infrastructure as Code (IaC):** Terraform scripts under `deployment/terraform/` to configure cloud networks, firewalls, database instances, and compute nodes.
* **CI/CD Pipelines:** Automated workflows under `deployment/ci-cd/` for lint checking, testing (pytest), container builds, and deployment pushes.
