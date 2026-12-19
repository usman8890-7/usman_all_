import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
import app.api.v1.system as system_module

def test_health_endpoint(client: TestClient):
    # Ensure system health endpoint responds successfully
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert "database" in data["services"]
    assert "redis" in data["services"]

def test_metrics_endpoint(client: TestClient):
    # Ensure metrics endpoint responds in Prometheus OpenMetrics text format
    response = client.get("/api/v1/metrics")
    assert response.status_code == 200
    assert "http_requests_total" in response.text
    assert "api_response_latency_seconds_count" in response.text
    assert "ai_tokens_consumed_total" in response.text

def test_system_status(client: TestClient):
    response = client.get("/api/v1/system/status")
    assert response.status_code == 200
    data = response.json()
    assert "cpu_usage_percent" in data
    assert "memory_usage_mb" in data
    assert "db_connection_pool_size" in data

def test_maintenance_mode(client: TestClient):
    # Verify we can enable maintenance mode
    resp_enable = client.post(
        "/api/v1/admin/maintenance",
        json={"maintenance_mode": True}
    )
    assert resp_enable.status_code == 200
    assert system_module.MAINTENANCE_MODE is True

    # Standard routes (like getting system status or conversations) should return 503
    resp_blocked = client.get("/api/v1/system/status")
    assert resp_blocked.status_code == 503
    assert resp_blocked.json()["status"] == "maintenance"

    # Health check is exempt, should still respond with 200 (or 503 with details, but not maintenance block)
    resp_health = client.get("/api/v1/health")
    assert resp_health.status_code in [200, 503]

    # Disable maintenance mode
    resp_disable = client.post(
        "/api/v1/admin/maintenance",
        json={"maintenance_mode": False}
    )
    assert resp_disable.status_code == 200
    assert system_module.MAINTENANCE_MODE is False

    # Standard routes are now restored
    resp_restored = client.get("/api/v1/system/status")
    assert resp_restored.status_code == 200

def test_backup_and_restore(client: TestClient):
    # Trigger manual backup
    resp_backup = client.post("/api/v1/backups/trigger")
    assert resp_backup.status_code == 200
    backup_data = resp_backup.json()
    assert "id" in backup_data
    assert backup_data["status"] == "completed"

    # List backups
    resp_list = client.get("/api/v1/backups/list")
    assert resp_list.status_code == 200
    backups = resp_list.json()
    assert len(backups) > 0
    assert any(b["id"] == backup_data["id"] for b in backups)

    # Restore from backup
    resp_restore = client.post(
        "/api/v1/backups/restore",
        json={"backup_id": backup_data["id"]}
    )
    assert resp_restore.status_code == 200
    restore_data = resp_restore.json()
    assert restore_data["status"] == "success"
    assert restore_data["backup_id"] == backup_data["id"]
