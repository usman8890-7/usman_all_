# System Requirements & Dependencies Specification

This document maps all libraries, frameworks, LLMs, database engines, cache layers, and step-by-step setup sequences for the **Enterprise AI Chatbot Platform**.

A professional PDF copy of this documentation has been successfully generated in your project root directory at:
[`/home/usman/LocalDisk/Ai-Chat-Bot/Enterprise_AI_Chatbot_Requirements_Guide.pdf`](file:///home/usman/LocalDisk/Ai-Chat-Bot/Enterprise_AI_Chatbot_Requirements_Guide.pdf)

---

## 1. System-Level Prerequisites
To host and compile this application, the target machine must support the following:

* **Python Runtime:** `3.12` or `3.13+`
* **Node.js Environment:** `v20.x` or `v22.x (LTS)`
* **PostgreSQL Server:** `v15.0+` with the `pgvector` extension enabled
* **Redis Cache:** `v7.0+`
* **Ollama Service:** Latest release (running locally on port `11434`)

---

## 2. Backend Libraries (FastAPI)
The backend service (located in `backend/`) uses these key dependencies defined in `requirements.txt`:

| Library Group | Library Name & Version | Core Role / Function |
| :--- | :--- | :--- |
| **API & Server Core** | `fastapi>=0.110.0`<br>`uvicorn[standard]>=0.28.0` | Asynchronous API routing, request validation, ASGI web server gateway. |
| **Database & Migrations** | `sqlalchemy>=2.0.0`<br>`alembic>=1.13.0`<br>`psycopg2-binary>=2.9.0` | PostgreSQL async ORM mapping, migration management, and database adapter driver. |
| **Document Parsers** | `pypdf2>=3.0.0`<br>`python-docx>=1.0.0`<br>`python-pptx>=1.0.0`<br>`openpyxl>=3.1.0`<br>`beautifulsoup4>=4.12.0`<br>`markdown>=3.5.0`<br>`python-magic>=0.4.27` | Extracts raw text from PDF, Word, PowerPoint, Excel, HTML, and Markdown files. Identifies file mime-types. |
| **AI, Math & Messaging** | `numpy>=1.24.0`<br>`websockets>=12.0` | Vector mathematics, Cosine similarity operations, and bidirectional streaming chat communication. |
| **Security & Logging** | `bcrypt>=4.1.0`<br>`pyjwt>=2.8.0`<br>`python-multipart>=0.0.9`<br>`python-dotenv>=1.0.0`<br>`loguru>=0.7.0` | Salted password hashing, JWT authentication tokens, form payload handling, environment config loading, and structured logs. |
| **Testing Client** | `pytest>=8.0.0`<br>`httpx>=0.27.0` | Automated test suite execution and asynchronous HTTP testing clients. |

---

## 3. Frontend Libraries (Next.js 15 & React 19)
The frontend dashboard and conversational interface (located in `frontend/`) use these key libraries:

| Dependency | Version Scope | Role / Visual Function |
| :--- | :--- | :--- |
| **next** | `15.5.21` | React framework with server-side rendering (SSR), routing, and Turbopack. |
| **react** / **react-dom** | `19.1.0` | Component state rendering and virtual DOM actions. |
| **zustand** | `>=5.0.14` | Client-side micro-state store managing active sessions and selections. |
| **@tanstack/react-query** | `>=5.101.4` | Server state management, data caching, and asynchronous API refetching. |
| **zod** / **react-hook-form** | `>=4.4.3` / `>=7.83.0` | Schema-based form validation and submission control. |
| **tailwindcss** | `>=4.0.0` | Utility styling framework for layouts and dark/light modes. |
| **framer-motion** | `>=12.42.2` | Rich UI micro-animations and route transitions. |
| **lucide-react** | `>=1.26.0` | Vector icon family used in sidebars and toolbars. |
| **recharts** | `>=3.10.0` | Interactive charts for the observability dashboard. |
| **react-markdown** / **react-syntax-highlighter** | `>=10.1.0` / `>=16.1.1` | Renders styled LLM response text with clean syntax-highlighted code blocks. |
| **socket.io-client** / **sonner** | `>=4.8.3` / `>=2.0.7` | WebSocket client for streams, and toast notifications. |

---

## 4. LLM & Vector Database Specs
* **LLM Engine:** Ollama local API runner with `Qwen 2.5-Coder (7B / 14B)` or `Llama 3.1 (8B)`.
* **Embedding Model:** Local Sentence-Transformers (`all-MiniLM-L6-v2` producing 384-dimension floats) or OpenAI Embeddings (1536 dimensions).
* **Vector Index:** PostgreSQL `pgvector` extension with Cosine Distance metrics and HNSW index tables.
* **Retrieval Mode:** Hybrid retrieval with Maximal Marginal Relevance (MMR) reranking (`lambda = 0.50`, `Top-K = 4`).

---

## 5. Step-by-Step Installation & Setup
Follow these steps to deploy and launch the services:

### Step 5.1: Create Environment Configurations
Create `.env` inside the `backend/` directory:
```bash
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/ai_chatbot
REDIS_URL=redis://localhost:6379/0
JWT_SECRET=super_secret_hmac_key_at_least_32_characters_long
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
OLLAMA_API_URL=http://localhost:11434/api
OLLAMA_MODEL=qwen2.5-coder:latest
ENVIRONMENT=development
```

Create `.env.local` inside the `frontend/` directory:
```bash
NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
NEXT_PUBLIC_WS_URL=ws://localhost:8000/api/v1/chat/ws
NEXT_PUBLIC_DEFAULT_LLM=qwen2.5-coder:latest
```

### Step 5.2: Install Host Services
```bash
# Ubuntu/Debian packages installation
sudo apt update && sudo apt install -y postgresql postgresql-contrib redis-server postgresql-16-pgvector
sudo systemctl start postgresql && sudo systemctl enable postgresql
sudo systemctl start redis-server && sudo systemctl enable redis-server

# Pull the Ollama Model
ollama pull qwen2.5-coder
```

### Step 5.3: Setup & Launch Backend
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

### Step 5.4: Setup & Launch Frontend
In a new terminal window:
```bash
cd frontend
npm install
npm run dev
```
You can now open the app UI at **`http://localhost:3000`** and the API docs at **`http://localhost:8000/docs`**.
