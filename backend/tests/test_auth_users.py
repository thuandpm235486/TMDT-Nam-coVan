from sqlalchemy import update

from app.modules.audit.models import AuditLog
from app.modules.audit.service import verify_chain
from app.core.config import settings
from tests.conftest import ADMIN, auth_headers, login


async def test_health(client):
    r = await client.get("/api/v1/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


async def test_login_ok_and_me_has_permissions(client):
    r = await login(client, *ADMIN)
    assert r.status_code == 200 and settings.refresh_cookie_name in r.cookies
    assert set(r.json()) == {"access_token", "token_type"}
    me = await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"})
    body = me.json()
    assert me.status_code == 200 and body["role"] == "super_admin"
    assert {"warehouse:create", "finance:view", "orders:ship", "hr:create"} <= set(body["permissions"])


async def test_me_permissions_for_warehouse_keeper(client):
    headers = await auth_headers(client, "kho@mocchithao.example.com")
    me = (await client.get("/api/v1/auth/me", headers=headers)).json()
    assert me["role"] == "warehouse_keeper" and me["role_name"] == "Nhân viên kho"
    assert "warehouse:view" in me["permissions"]
    assert not any(p.startswith("finance:") or p.startswith("ecom:") for p in me["permissions"])


async def test_login_wrong_password(client):
    assert (await login(client, ADMIN[0], "sai-mat-khau")).status_code == 401


async def test_me_requires_token(client):
    assert (await client.get("/api/v1/auth/me")).status_code == 401


async def test_refresh_returns_new_access_token(client):
    await login(client, *ADMIN)
    r = await client.post("/api/v1/auth/refresh")
    assert r.status_code == 200 and r.json()["access_token"]


async def test_refresh_without_cookie_is_401(client):
    assert (await client.post("/api/v1/auth/refresh")).status_code == 401


async def test_users_requires_hr_permission(client):
    h = await auth_headers(client, "kho@mocchithao.example.com")
    assert (await client.get("/api/v1/users", headers=h)).status_code == 403
    body = {"email": "x@test.vn", "full_name": "X", "password": "Matkhau123", "role_code": "sales_cs"}
    assert (await client.post("/api/v1/users", headers=h, json=body)).status_code == 403


async def test_admin_creates_user_and_duplicate_conflict(client):
    h = await auth_headers(client, ADMIN[0], ADMIN[1])
    body = {"email": "moi@test.vn", "full_name": "Moi", "password": "Matkhau123", "role_code": "sales_cs"}
    assert (await client.post("/api/v1/users", headers=h, json=body)).status_code == 201
    assert (await client.post("/api/v1/users", headers=h, json=body)).status_code == 409


async def test_audit_chain_valid_then_tamper_detected(client, session_factory):
    await login(client, *ADMIN)
    await login(client, ADMIN[0], "sai")
    async with session_factory() as s:
        assert await verify_chain(s) is True
        await s.execute(update(AuditLog).where(AuditLog.id == 1).values(action="bi_sua"))
        await s.commit()
    async with session_factory() as s:
        assert await verify_chain(s) is False
