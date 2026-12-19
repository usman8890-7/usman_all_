from app.core.config import settings

def test_public_root(client):
    response = client.get("/")
    assert response.status_code == 200
    assert "documentation" in response.json()

def test_login_superadmin(client):
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": settings.FIRST_SUPERADMIN_EMAIL,
            "password": settings.FIRST_SUPERADMIN_PASSWORD,
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == settings.FIRST_SUPERADMIN_EMAIL

def test_login_invalid_credentials(client):
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "wrong@wrong.com",
            "password": "wrongpassword",
        },
    )
    assert response.status_code == 401

def test_register_flow(client):
    reg_data = {
        "first_name": "John",
        "last_name": "Doe",
        "email": "johndoe@example.com",
        "password": "StrongPassword123!",
        "company": "FastTech",
        "job_title": "Developer"
    }
    response = client.post("/api/v1/auth/register", json=reg_data)
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "johndoe@example.com"
    assert data["first_name"] == "John"
    
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "johndoe@example.com", "password": "StrongPassword123!"}
    )
    assert login_resp.status_code == 200
    assert "access_token" in login_resp.json()

def test_weak_password_registration(client):
    reg_data = {
        "first_name": "John",
        "last_name": "Doe",
        "email": "johndoe2@example.com",
        "password": "weakpassword123",
        "company": "FastTech",
        "job_title": "Developer"
    }
    response = client.post("/api/v1/auth/register", json=reg_data)
    assert response.status_code == 400
    assert "password" in response.json()["detail"].lower()


def test_get_me_protected(client):
    me_resp = client.get("/api/v1/auth/me")
    assert me_resp.status_code == 401
    
    login_resp = client.post(
        "/api/v1/auth/login",
        json={
            "email": settings.FIRST_SUPERADMIN_EMAIL,
            "password": settings.FIRST_SUPERADMIN_PASSWORD,
        },
    )
    token = login_resp.json()["access_token"]
    
    headers = {"Authorization": f"Bearer {token}"}
    me_resp2 = client.get("/api/v1/auth/me", headers=headers)
    assert me_resp2.status_code == 200
    assert me_resp2.json()["email"] == settings.FIRST_SUPERADMIN_EMAIL

def test_user_management_rbac(client):
    reg_data = {
        "first_name": "User",
        "last_name": "Ordinary",
        "email": "ordinary@example.com",
        "password": "OrdinaryPass123!",
        "company": "FastTech",
        "job_title": "Agent"
    }
    client.post("/api/v1/auth/register", json=reg_data)
    
    login_user = client.post(
        "/api/v1/auth/login",
        json={"email": "ordinary@example.com", "password": "OrdinaryPass123!"}
    )
    user_token = login_user.json()["access_token"]
    
    resp = client.get("/api/v1/users/", headers={"Authorization": f"Bearer {user_token}"})
    assert resp.status_code == 403

    login_admin = client.post(
        "/api/v1/auth/login",
        json={
            "email": settings.FIRST_SUPERADMIN_EMAIL,
            "password": settings.FIRST_SUPERADMIN_PASSWORD,
        },
    )
    admin_token = login_admin.json()["access_token"]
    
    resp_admin = client.get("/api/v1/users/", headers={"Authorization": f"Bearer {admin_token}"})
    assert resp_admin.status_code == 200
    items = resp_admin.json()["items"]
    assert len(items) > 0
