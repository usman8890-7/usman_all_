"""
Phase 5 Integration Tests.
Covers: knowledge articles, categories, tags, collections, document upload, search, storage.
"""
import io
import pytest
from fastapi.testclient import TestClient
from app.core.config import settings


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


def setup_org(client: TestClient, auth_headers: dict) -> str:
    """Create an org and return its ID + context headers."""
    response = client.post(
        "/api/v1/organizations/",
        json={"name": "Knowledge Test Org"},
        headers=auth_headers
    )
    return response.json()["id"]


# ===== Categories =====
def test_category_crud(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # Create parent category
    resp = client.post("/api/v1/categories/", json={"name": "Documentation", "color": "#3b82f6"}, headers=ctx)
    assert resp.status_code == 201
    parent_id = resp.json()["id"]

    # Create child category
    resp = client.post("/api/v1/categories/", json={"name": "API Docs", "parent_id": parent_id}, headers=ctx)
    assert resp.status_code == 201
    assert resp.json()["parent_id"] == parent_id

    # List
    resp = client.get("/api/v1/categories/", headers=ctx)
    assert resp.status_code == 200
    assert len(resp.json()) == 2


# ===== Tags =====
def test_tag_crud(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    resp = client.post("/api/v1/tags/", json={"name": "important"}, headers=ctx)
    assert resp.status_code == 201

    resp = client.get("/api/v1/tags/", headers=ctx)
    assert resp.status_code == 200
    assert any(t["name"] == "important" for t in resp.json())


# ===== Collections =====
def test_collection_crud(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    resp = client.post("/api/v1/collections/", json={"name": "FAQ", "description": "Frequently Asked Questions"}, headers=ctx)
    assert resp.status_code == 201
    col_id = resp.json()["id"]

    resp = client.get("/api/v1/collections/", headers=ctx)
    assert resp.status_code == 200
    assert len(resp.json()) >= 1


# ===== Knowledge Articles =====
def test_article_lifecycle(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # Create
    payload = {
        "title": "Getting Started Guide",
        "content": "This is a comprehensive getting started guide for our platform.",
        "description": "Intro guide",
        "keywords": "guide,intro,start",
        "tag_names": ["guide", "onboarding"]
    }
    resp = client.post("/api/v1/knowledge/", json=payload, headers=ctx)
    assert resp.status_code == 201
    article = resp.json()
    article_id = article["id"]
    assert article["status"] == "draft"
    assert article["version"] == 1
    assert len(article["tags"]) == 2

    # Update
    resp = client.put(f"/api/v1/knowledge/{article_id}", json={
        "title": "Getting Started Guide v2",
        "change_summary": "Updated title"
    }, headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["version"] == 2

    # Publish
    resp = client.post(f"/api/v1/knowledge/{article_id}/publish", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["status"] == "published"

    # Archive
    resp = client.post(f"/api/v1/knowledge/{article_id}/archive", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["status"] == "archived"

    # Restore
    resp = client.post(f"/api/v1/knowledge/{article_id}/restore", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["status"] == "draft"

    # Version history
    resp = client.get(f"/api/v1/knowledge/{article_id}/versions", headers=ctx)
    assert resp.status_code == 200
    versions = resp.json()
    assert len(versions) >= 2


# ===== Document Upload =====
def test_document_upload_and_processing(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # Upload a txt file
    content = b"Hello World. This is a test document.\n\nIt has multiple paragraphs.\n\nThird paragraph here."
    file = io.BytesIO(content)
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("test_doc.txt", file, "text/plain")},
        headers=ctx
    )
    assert resp.status_code == 201
    doc = resp.json()
    doc_id = doc["id"]
    assert doc["original_name"] == "test_doc.txt"
    assert doc["file_type"] == "txt"
    assert doc["file_size"] == len(content)

    # List documents
    resp = client.get("/api/v1/documents/", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["total"] >= 1

    # Get document detail
    resp = client.get(f"/api/v1/documents/{doc_id}", headers=ctx)
    assert resp.status_code == 200

    # Duplicate upload should fail
    file2 = io.BytesIO(content)
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("test_doc_copy.txt", file2, "text/plain")},
        headers=ctx
    )
    assert resp.status_code == 409  # Duplicate detected

    # Invalid extension
    bad_file = io.BytesIO(b"binary data")
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": ("malware.exe", bad_file, "application/octet-stream")},
        headers=ctx
    )
    assert resp.status_code == 400


# ===== Search =====
def test_search(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # Create searchable article
    client.post("/api/v1/knowledge/", json={
        "title": "Searchable Article About Payments",
        "content": "Payment processing and billing integration docs.",
        "keywords": "payment,billing"
    }, headers=ctx)

    # Search
    resp = client.get("/api/v1/search/?query=payment", headers=ctx)
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] >= 1
    assert data["query"] == "payment"

    # Search history
    resp = client.get("/api/v1/search/history", headers=ctx)
    assert resp.status_code == 200
    assert len(resp.json()) >= 1


# ===== Storage =====
def test_storage_usage(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    resp = client.get("/api/v1/storage/", headers=ctx)
    assert resp.status_code == 200
    data = resp.json()
    assert "total_bytes" in data
    assert "usage_percentage" in data


# ===== Uploads =====
def test_uploads_list(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    resp = client.get("/api/v1/uploads/", headers=ctx)
    assert resp.status_code == 200
