import pytest

from tests.conftest import ADMIN, auth_headers


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "email,role,product_status,stock_status,confirm_status,ship_status,delete_status,staff_status",
    [
        ("kho@mocchithao.example.com", "warehouse_keeper", 403, 200, 403, 403, 403, 403),
        ("banhang@mocchithao.example.com", "sales_cs", 200, 403, 404, 403, 403, 403),
        ("ketoan@mocchithao.example.com", "accountant_qc", 403, 403, 403, 403, 403, 403),
    ],
)
async def test_staff_permissions(client, email, role, product_status, stock_status,
                                 confirm_status, ship_status, delete_status, staff_status):
    headers = await auth_headers(client, email)
    me = (await client.get("/api/v1/auth/me", headers=headers)).json()
    assert me["role"] == role
    assert "?" not in me["full_name"] and "?" not in me["role_name"]
    for path in ("/orders", "/orders/products"):
        assert (await client.get("/api/v1" + path, headers=headers)).status_code == (200 if role == "sales_cs" else 403)
    assert (await client.get("/api/v1/inventory/lots", headers=headers)).status_code == stock_status
    assert (await client.get("/api/v1/warehouses/dispatch", headers=headers)).status_code == (200 if role == "warehouse_keeper" else 403)
    assert (await client.post("/api/v1/warehouses/dispatch/999999", headers=headers, json={"carrier":"ghn"})).status_code == (404 if role == "warehouse_keeper" else 403)
    assert (await client.get("/api/v1/reports/revenue", headers=headers)).status_code == (200 if role == "accountant_qc" else 403)
    assert (await client.get("/api/v1/admin/ecom-products", headers=headers)).status_code == product_status
    assert (await client.get("/api/v1/products", headers=headers)).status_code == stock_status
    assert (await client.get("/api/v1/users", headers=headers)).status_code == staff_status
    assert (await client.post("/api/v1/orders/999999/confirm", headers=headers, json={})).status_code == confirm_status
    assert (await client.post("/api/v1/orders/999999/ship", headers=headers, json={"carrier": "ghn"})).status_code == ship_status
    assert (await client.delete("/api/v1/orders/999999", headers=headers)).status_code == delete_status
    assert (await client.delete("/api/v1/admin/ecom-products/999999", headers=headers)).status_code == 403
    assert (await client.post("/api/v1/orders/999999/cancel", headers=headers, json={})).status_code == 403
    assert (await client.put("/api/v1/admin/ecom-products/999999", headers=headers, json={})).status_code == 403


@pytest.mark.asyncio
async def test_admin_can_access_staff_and_order_actions(client):
    headers = await auth_headers(client, ADMIN[0], ADMIN[1])
    assert (await client.get("/api/v1/users", headers=headers)).status_code == 200
    assert (await client.post("/api/v1/orders/999999/ship", headers=headers, json={"carrier": "ghn"})).status_code == 404


@pytest.mark.asyncio
async def test_customer_cannot_access_staff_apis(client):
    account = {"email": "customer@example.com", "full_name": "Khách hàng", "password": "Password123"}
    assert (await client.post("/api/v1/auth/register", json=account)).status_code == 201
    login = await client.post("/api/v1/auth/login", json={"email": account["email"], "password": account["password"]})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert (await client.get("/api/v1/orders/mine", headers=headers)).status_code == 200
    for path in ("/api/v1/orders", "/api/v1/admin/ecom-products", "/api/v1/products", "/api/v1/users"):
        assert (await client.get(path, headers=headers)).status_code == 403


@pytest.mark.asyncio
async def test_sales_cannot_override_price(client, session_factory):
    from decimal import Decimal
    from app.modules.ecom_catalog.models import EcomProduct, ProductVariant
    from app.modules.products.models import Product, ProductCategory

    async with session_factory() as db:
        category = ProductCategory(code="TEST", name="Test")
        db.add(category)
        await db.flush()
        product = Product(sku="TEST-1", name="Test", category_id=category.id, unit="hộp", product_type="finished_good")
        listing = EcomProduct(category_id=category.id, slug="test-item", name="Test", is_published=True)
        db.add_all([product, listing])
        await db.flush()
        db.add(ProductVariant(ecom_product_id=listing.id, product_id=product.id, pack_label="Hộp", retail_price=Decimal("120000")))
        await db.commit()
        product_id = product.id

    headers = await auth_headers(client, "banhang@mocchithao.example.com")
    body = {"customer_name": "Test", "items": [{"product_id": product_id, "quantity": 1, "unit_price": 1}]}
    assert (await client.post("/api/v1/orders", headers=headers, json=body)).status_code == 403
    body["items"][0]["unit_price"] = 120000
    assert (await client.post("/api/v1/orders", headers=headers, json=body)).status_code == 201
