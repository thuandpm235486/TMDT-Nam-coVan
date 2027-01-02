import pytest

from tests.conftest import ADMIN


@pytest.mark.asyncio
async def test_customer_and_admin_sessions_are_independent(client):
    customer = {"email": "customer@example.com", "full_name": "Khách hàng", "password": "Password123"}
    assert (await client.post("/api/v1/auth/register", json=customer)).status_code == 201
    store, admin = {"X-Session-Scope": "store"}, {"X-Session-Scope": "admin"}
    customer_login = {"email": customer["email"], "password": customer["password"]}
    admin_login = {"email": ADMIN[0], "password": ADMIN[1]}
    assert (await client.post("/api/v1/auth/login", headers=store, json=customer_login)).status_code == 200
    assert (await client.post("/api/v1/auth/login", headers=admin, json=admin_login)).status_code == 200

    async def role(scope):
        response = await client.post("/api/v1/auth/refresh", headers=scope)
        assert response.status_code == 200
        access = response.json()["access_token"]
        return (await client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access}"})).json()["role"]

    assert await role(store) == "customer"
    assert await role(admin) == "super_admin"
    assert (await client.post("/api/v1/auth/login", headers=store, json=admin_login)).status_code == 403
    assert (await client.post("/api/v1/auth/login", headers=admin, json=customer_login)).status_code == 403
    assert await role(store) == "customer"
    assert await role(admin) == "super_admin"

    assert (await client.post("/api/v1/auth/logout", headers=admin)).status_code == 204
    assert (await client.post("/api/v1/auth/refresh", headers=admin)).status_code == 401
    assert await role(store) == "customer"
    assert (await client.post("/api/v1/auth/login", headers=admin, json=admin_login)).status_code == 200
    assert (await client.post("/api/v1/auth/logout", headers=store)).status_code == 204
    assert (await client.post("/api/v1/auth/refresh", headers=store)).status_code == 401
    assert await role(admin) == "super_admin"
