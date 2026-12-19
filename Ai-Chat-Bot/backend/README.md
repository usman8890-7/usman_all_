# Enterprise AI Chatbot Platform Backend Service

This is the backend service foundation and authentication module of the Enterprise AI Chatbot Platform. It is built using **FastAPI**, **SQLAlchemy 2.x**, and **PostgreSQL**, following Clean Architecture principles.

---

## Technical Stack

*   **Language**: Python 3.13+
*   **Framework**: FastAPI
*   **Database**: PostgreSQL
*   **ORM**: SQLAlchemy 2.0
*   **Migrations**: Alembic
*   **Structured Logging**: Loguru
*   **Auth**: JWT (with Token rotation and blacklisting)
*   **Hashing**: bcrypt

---

## Directory Structure

```
backend/
├── alembic/              # Database migration version scripts
├── app/
│   ├── api/              # API endpoints and route logic
│   ├── core/             # Configuration, DB engine, security helpers
│   ├── database/         # Seeding script
│   ├── dependencies/     # JWT extraction, RBAC auth checker
│   ├── middleware/       # CORSMiddleware, logging interceptor
│   ├── models/           # SQLAlchemy schemas (PostgreSQL)
│   ├── schemas/          # Pydantic validation schemas
│   ├── services/         # Business logic layer
│   ├── utils/            # Custom exception handlers
│   └── main.py           # FastAPI entrypoint
├── tests/                # Pytest suites
├── Dockerfile            # Container build recipe
├── docker-compose.yml    # Service composition configurations
├── requirements.txt      # Python package list
└── README.md             # Integration document
```

---

## Setup & Running Locally

### 1. Configure Environments
Copy `.env.example` to `.env` and fill the variables:
```bash
cp .env.example .env
```

### 2. Local Installation
Create a Python virtual environment and install dependencies:
```bash
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 3. Database Migrations
Run Alembic upgrade to apply the database migrations:
```bash
# Offline/Local development db initialization:
alembic revision --autogenerate -m "Initial schema migration"
alembic upgrade head
```

### 4. Start the Application
Start the development server:
```bash
uvicorn app.main:app --reload
```
Once started, you can access:
*   Interactive API Swagger Docs: [http://localhost:8000/docs](http://localhost:8000/docs)
*   ReDoc documentation: [http://localhost:8000/redoc](http://localhost:8000/redoc)

---

## Running with Docker Compose (Recommended)

To start the database, Redis, and backend service in one step:
```bash
docker compose up --build
```
This will automatically launch the database, run migrations, seed the initial permissions, roles, and create the default superadmin user.

### Default Credentials
*   **Email**: `superadmin@company.com`
*   **Password**: `SuperSecurePass123!`

---

## Testing

To run the Pytest suite, execute:
```bash
PYTHONPATH=. pytest tests/
```
