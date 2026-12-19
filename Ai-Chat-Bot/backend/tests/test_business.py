import pytest
from uuid import uuid4
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.models.models import User, Role, Organization, Plan, Subscription
from app.core.config import settings

# Helper to generate authorization headers
def get_auth_header(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": settings.FIRST_SUPERADMIN_EMAIL,
            "password": settings.FIRST_SUPERADMIN_PASSWORD,
        }
    )
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}

def test_organization_flow(client: TestClient):
    auth_headers = get_auth_header(client)
    
    # 1. Create Organization
    org_payload = {
        "name": "Test Enterprise Org",
        "industry": "Technology",
        "country": "USA"
    }
    response = client.post("/api/v1/organizations/", json=org_payload, headers=auth_headers)
    assert response.status_code == 201
    org_data = response.json()
    assert org_data["name"] == "Test Enterprise Org"
    org_id = org_data["id"]

    # 2. Get Organization details
    response = client.get(f"/api/v1/organizations/{org_id}", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["name"] == "Test Enterprise Org"

    # 3. List user's organizations
    response = client.get("/api/v1/organizations/", headers=auth_headers)
    assert response.status_code == 200
    assert len(response.json()) >= 1

def test_workspace_flow(client: TestClient):
    auth_headers = get_auth_header(client)
    
    # Create an organization first to get an ID
    org_response = client.post(
        "/api/v1/organizations/",
        json={"name": "Workspace Org"},
        headers=auth_headers
    )
    org_id = org_response.json()["id"]
    
    # Add organization header to context
    context_headers = {**auth_headers, "X-Organization-ID": org_id}

    # 1. Create Workspace
    ws_payload = {
        "name": "Engineering Workspace",
        "description": "Dev & QA workspace"
    }
    response = client.post("/api/v1/workspaces/", json=ws_payload, headers=context_headers)
    assert response.status_code == 201
    ws_data = response.json()
    assert ws_data["name"] == "Engineering Workspace"
    ws_id = ws_data["id"]

    # 2. List workspaces
    response = client.get("/api/v1/workspaces/", headers=context_headers)
    assert response.status_code == 200
    workspaces = response.json()
    # General (seeded by default) + Engineering Workspace = 2
    assert len(workspaces) >= 2

def test_customer_flow(client: TestClient):
    auth_headers = get_auth_header(client)
    
    org_response = client.post(
        "/api/v1/organizations/",
        json={"name": "Customer Org"},
        headers=auth_headers
    )
    org_id = org_response.json()["id"]
    context_headers = {**auth_headers, "X-Organization-ID": org_id}

    # 1. Create Customer
    customer_payload = {
        "name": "John Doe",
        "email": "john@company.com",
        "phone": "+1234567890",
        "country": "Canada",
        "company": "Enterprise Corp",
        "source": "website_chat",
        "tags": ["vip", "lead"]
    }
    response = client.post("/api/v1/customers/", json=customer_payload, headers=context_headers)
    assert response.status_code == 201
    customer_data = response.json()
    assert customer_data["name"] == "John Doe"
    assert len(customer_data["tags"]) == 2
    customer_id = customer_data["id"]

    # 2. Search & filter customers
    response = client.get("/api/v1/customers/?query=John", headers=context_headers)
    assert response.status_code == 200
    search_data = response.json()
    assert search_data["total"] == 1
    assert search_data["items"][0]["name"] == "John Doe"

    # 3. Add Customer Note
    note_payload = {"content": "This is an important note about John."}
    response = client.post(f"/api/v1/customers/{customer_id}/notes", json=note_payload, headers=context_headers)
    assert response.status_code == 201
    note_data = response.json()
    assert note_data["content"] == note_payload["content"]

def test_apikey_flow(client: TestClient):
    auth_headers = get_auth_header(client)
    
    org_response = client.post(
        "/api/v1/organizations/",
        json={"name": "API Key Org"},
        headers=auth_headers
    )
    org_id = org_response.json()["id"]
    context_headers = {**auth_headers, "X-Organization-ID": org_id}

    # 1. Generate API Key
    key_payload = {
        "name": "Live Webhook Key",
        "permissions": ["chats:read", "chats:write"]
    }
    response = client.post("/api/v1/api-keys/", json=key_payload, headers=context_headers)
    assert response.status_code == 201
    key_data = response.json()
    assert "plain_text_key" in key_data
    assert key_data["key_details"]["name"] == "Live Webhook Key"
    key_id = key_data["key_details"]["id"]

    # 2. List API Keys
    response = client.get("/api/v1/api-keys/", headers=context_headers)
    assert response.status_code == 200
    assert len(response.json()) >= 1

    # 3. Revoke API Key
    response = client.delete(f"/api/v1/api-keys/{key_id}", headers=context_headers)
    assert response.status_code == 204

def test_dashboard_and_subscription_flow(client: TestClient):
    auth_headers = get_auth_header(client)
    
    org_response = client.post(
        "/api/v1/organizations/",
        json={"name": "Dashboard Org"},
        headers=auth_headers
    )
    org_id = org_response.json()["id"]
    context_headers = {**auth_headers, "X-Organization-ID": org_id}

    # 1. Fetch Subscription details
    response = client.get("/api/v1/subscriptions/", headers=context_headers)
    assert response.status_code == 200
    assert response.json()["plan"]["name"] == "Starter"

    # 2. Fetch Dashboard Overview
    response = client.get("/api/v1/dashboard/", headers=context_headers)
    assert response.status_code == 200
    dashboard_data = response.json()
    assert "statistics" in dashboard_data
    assert "usage" in dashboard_data
    assert dashboard_data["usage"]["plan"] == "Starter"
