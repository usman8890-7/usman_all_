import pytest
from fastapi.testclient import TestClient
from uuid import uuid4
from app.services.crawler.cleaner import ContentCleaner
from app.services.crawler.extractor import ContentExtractor
from app.services.crawler.deduplicator import Deduplicator
from app.services.crawler.change_detector import ChangeDetector
from app.core.config import settings

def get_auth_header(client: TestClient) -> dict:
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": settings.FIRST_SUPERADMIN_EMAIL,
            "password": settings.FIRST_SUPERADMIN_PASSWORD,
        }
    )
    return {"Authorization": f"Bearer {response.json()['access_token']}"}

def setup_org(client: TestClient, auth_headers: dict) -> str:
    response = client.post(
        "/api/v1/organizations/",
        json={"name": "Sync Test Org"},
        headers=auth_headers
    )
    return response.json()["id"]

# ===== Unit Tests =====

def test_content_cleaner():
    html = """
    <html>
        <head><title>Test title</title></head>
        <body>
            <header>header text</header>
            <nav>nav text</nav>
            <div class="cookie-banner">cookie consent</div>
            <main>
                <h1>Main Heading</h1>
                <p>Paragraph text.</p>
            </main>
            <footer>footer text</footer>
        </body>
    </html>
    """
    cleaned = ContentCleaner.clean(html)
    assert "Main Heading" in cleaned
    assert "Paragraph text." in cleaned
    assert "header text" in cleaned
    assert "nav text" in cleaned
    assert "cookie consent" not in cleaned
    assert "footer text" in cleaned

def test_content_extractor():
    html = """
    <html>
        <head>
            <title>My Cool Page</title>
            <link rel="canonical" href="https://example.com/canonical-cool">
            <meta name="author" content="Jane Doe">
        </head>
        <body>
            <h1>Heading 1</h1>
            <h2>Heading 2</h2>
            <a href="/subpage">Link</a>
            <img src="/image.png" alt="Alt text">
        </body>
    </html>
    """
    extracted = ContentExtractor.extract(html, "https://example.com/start")
    assert extracted["title"] == "My Cool Page"
    assert extracted["canonical_url"] == "https://example.com/canonical-cool"
    assert extracted["author"] == "Jane Doe"
    assert len(extracted["headings"]) == 2
    assert "https://example.com/subpage" in extracted["links"]
    assert len(extracted["images"]) == 1
    assert extracted["images"][0]["alt"] == "Alt text"

def test_deduplicator():
    text1 = "Hello World! This is a test."
    text2 = "Hello   World!\nThis is a test."
    text3 = "Different content entirely."
    
    hash1 = Deduplicator.compute_checksum(text1)
    hash2 = Deduplicator.compute_checksum(text2)
    hash3 = Deduplicator.compute_checksum(text3)

    assert hash1 == hash2
    assert hash1 != hash3

def test_change_detector():
    old = {
        "url1": "hash_a",
        "url2": "hash_b"
    }
    new = {
        "url2": "hash_b_modified",
        "url3": "hash_c"
    }
    added, updated, deleted = ChangeDetector.detect_changes(old, new)
    assert added == {"url3"}
    assert updated == {"url2"}
    assert deleted == {"url1"}

# ===== Integration Tests =====

def test_crawler_crud_and_sync(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # 1. Create Crawler
    payload = {
        "name": "Documentation Crawler",
        "root_url": "https://example.com/docs",
        "depth_limit": 2,
        "page_limit": 10,
        "schedule": "hourly"
    }
    resp = client.post("/api/v1/crawlers/", json=payload, headers=ctx)
    assert resp.status_code == 201
    crawler = resp.json()
    assert crawler["name"] == "Documentation Crawler"
    crawler_id = crawler["id"]

    # 2. Get Crawler
    resp = client.get(f"/api/v1/crawlers/{crawler_id}", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["root_url"] == "https://example.com/docs"

    # 3. List Crawlers
    resp = client.get("/api/v1/crawlers/", headers=ctx)
    assert resp.status_code == 200
    assert len(resp.json()) >= 1

    # 4. Trigger Sync
    resp = client.post(f"/api/v1/crawlers/{crawler_id}/sync", headers=ctx)
    assert resp.status_code == 202
    assert "triggered" in resp.json()["message"]

    # 5. Delete Crawler
    resp = client.delete(f"/api/v1/crawlers/{crawler_id}", headers=ctx)
    assert resp.status_code == 204


def test_connector_crud_and_sync(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    # 1. Create Connector
    payload = {
        "name": "RSS News Feed",
        "type": "rss_feed",
        "config": {"feed_url": "https://hnrss.org/frontpage"},
        "schedule": "daily"
    }
    resp = client.post("/api/v1/connectors/", json=payload, headers=ctx)
    assert resp.status_code == 201
    connector = resp.json()
    assert connector["name"] == "RSS News Feed"
    connector_id = connector["id"]

    # 2. Get Connector
    resp = client.get(f"/api/v1/connectors/{connector_id}", headers=ctx)
    assert resp.status_code == 200
    assert resp.json()["config"]["feed_url"] == "https://hnrss.org/frontpage"

    # 3. List Connectors
    resp = client.get("/api/v1/connectors/", headers=ctx)
    assert resp.status_code == 200
    assert len(resp.json()) >= 1

    # 4. Trigger Sync
    resp = client.post(f"/api/v1/connectors/{connector_id}/sync", headers=ctx)
    assert resp.status_code == 202
    assert "triggered" in resp.json()["message"]

    # 5. Delete Connector
    resp = client.delete(f"/api/v1/connectors/{connector_id}", headers=ctx)
    assert resp.status_code == 204


def test_sync_jobs_list(client):
    auth = get_auth_header(client)
    org_id = setup_org(client, auth)
    ctx = {**auth, "X-Organization-ID": org_id}

    resp = client.get("/api/v1/jobs/", headers=ctx)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)
