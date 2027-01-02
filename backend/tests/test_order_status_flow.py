from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.modules.ecom_catalog.models import EcomProduct, ProductVariant
from app.modules.inventory.models import InventoryLot
from app.modules.orders.models import Order
from app.modules.products.models import Product, ProductCategory
from app.modules.users.models import User
from app.modules.warehouses.models import Warehouse
from tests.conftest import ADMIN, auth_headers


@pytest.mark.asyncio
async def test_confirmation_does_not_complete_order(client, session_factory):
    customer = {"email": "order-customer@example.com", "full_name": "Khách hàng", "password": "Password123"}
    assert (await client.post("/api/v1/auth/register", json=customer)).status_code == 201
    async with session_factory() as db:
        admin_user = await db.scalar(select(User).where(User.email == ADMIN[0]))
        customer_user = await db.scalar(select(User).where(User.email == customer["email"]))
        category = ProductCategory(code="ORDER-FLOW", name="Sản phẩm")
        warehouse = Warehouse(code="ORDER-FLOW", name="Kho", kind="finished_goods_cold")
        db.add_all([category, warehouse])
        await db.flush()
        product = Product(sku="ORDER-FLOW", name="Nấm", category_id=category.id, unit="hộp", product_type="finished_good")
        listing = EcomProduct(category_id=category.id, slug="order-flow", name="Nấm", is_published=True)
        db.add_all([product, listing])
        await db.flush()
        db.add(ProductVariant(ecom_product_id=listing.id, product_id=product.id, pack_label="Hộp", retail_price=Decimal("120000")))
        db.add(InventoryLot(lot_code="ORDER-FLOW", product_id=product.id, warehouse_id=warehouse.id,
                            initial_quantity=10, quantity_on_hand=10, reserved_quantity=0,
                            received_date=date.today(), created_by_id=admin_user.id))
        await db.commit()
        product_id, customer_id = product.id, customer_user.id

    admin = await auth_headers(client, ADMIN[0], ADMIN[1])
    created = await client.post("/api/v1/orders", headers=admin,
        json={"customer_name": "Khách hàng", "items": [{"product_id": product_id, "quantity": 1, "unit_price": 120000}]})
    assert created.status_code == 201
    order_id = created.json()["id"]
    async with session_factory() as db:
        order = await db.get(Order, order_id)
        order.customer_user_id = customer_id
        await db.commit()
    login = await client.post("/api/v1/auth/login", headers={"X-Session-Scope": "store"},
                              json={"email": customer["email"], "password": customer["password"]})
    customer_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    assert (await client.post(f"/api/v1/orders/{order_id}/complete", headers=admin)).status_code == 422
    sales = await auth_headers(client, "banhang@mocchithao.example.com")
    keeper = await auth_headers(client, "kho@mocchithao.example.com")
    finance = await auth_headers(client, "ketoan@mocchithao.example.com")
    confirmed = await client.post(f"/api/v1/orders/{order_id}/confirm", headers=sales, json={})
    assert confirmed.status_code == 200
    assert confirmed.json()["items"][0]["allocations"] == []
    options = (await client.get("/api/v1/orders/products", headers=sales)).json()
    assert options[0]["available_quantity"] is None
    assert confirmed.json()["status"] == "confirmed"
    assert confirmed.json()["shipped_at"] is None and confirmed.json()["completed_at"] is None
    assert (await client.get("/api/v1/orders/mine", headers=customer_headers)).json()[0]["status"] == "confirmed"
    assert (await client.post(f"/api/v1/orders/{order_id}/complete", headers=admin)).status_code == 422
    queue = (await client.get("/api/v1/warehouses/dispatch", headers=keeper)).json()
    assert len(queue) == 1 and set(queue[0]) == {"id", "code", "lines"}
    assert queue[0]["lines"][0]["sku"] == "ORDER-FLOW"
    shipped = await client.post(f"/api/v1/warehouses/dispatch/{order_id}", headers=keeper, json={"carrier": "ghn"})
    assert shipped.status_code == 204
    assert (await client.get("/api/v1/reports/revenue", headers=finance)).json()["orders"] == 0
    assert (await client.get("/api/v1/orders/mine", headers=customer_headers)).json()[0]["status"] == "shipping"
    completed = await client.post(f"/api/v1/orders/{order_id}/complete", headers=sales)
    assert completed.status_code == 200 and completed.json()["status"] == "completed"
    assert (await client.get("/api/v1/orders/mine", headers=customer_headers)).json()[0]["status"] == "completed"
    report = (await client.get("/api/v1/reports/revenue", headers=finance)).json()
    assert report["total"] == 120000 and report["orders"] == 1
    day = report["days"][0]["day"]
    assert (await client.get(f"/api/v1/reports/revenue?start={day}&end={day}", headers=finance)).json() == report
    assert (await client.get("/api/v1/reports/revenue?end=2000-01-01", headers=finance)).json()["total"] == 0


async def test_revenue_separates_demo_and_live_at_vietnam_midnight(client, session_factory):
    from datetime import datetime, timezone

    async with session_factory() as db:
        actor = await db.scalar(select(User.id).where(User.email == ADMIN[0]))
        for code, hour in [("DEMO-1", 16), ("WC-2", 17), ("ORD-3", 17)]:
            db.add(Order(order_code=code, status="completed", total_amount=100,
                         note="WooCommerce (demo)" if code == "WC-2" else None,
                         customer_name="Test", created_by_id=actor,
                         completed_at=datetime(2026, 12, 31, hour, tzinfo=timezone.utc)))
        await db.commit()

    headers = await auth_headers(client, "ketoan@mocchithao.example.com")
    url = "/api/v1/reports/revenue"
    demo = (await client.get(url + "?source=demo", headers=headers)).json()
    assert demo["total"] == 200
    assert [day["day"] for day in demo["days"]] == ["2027-01-01", "2026-12-31"]
    live = (await client.get(url + "?source=live&start=2027-01-01", headers=headers)).json()
    assert live["total"] == 100 and live["orders"] == 1
    assert (await client.get(url + "?start=2027-01-02&end=2027-01-01", headers=headers)).status_code == 422
