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
    confirmed = await client.post(f"/api/v1/orders/{order_id}/confirm", headers=admin, json={})
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "confirmed"
    assert confirmed.json()["shipped_at"] is None and confirmed.json()["completed_at"] is None
    assert (await client.get("/api/v1/orders/mine", headers=customer_headers)).json()[0]["status"] == "confirmed"
    assert (await client.post(f"/api/v1/orders/{order_id}/complete", headers=admin)).status_code == 422
    shipped = await client.post(f"/api/v1/orders/{order_id}/ship", headers=admin, json={"carrier": "ghn"})
    assert shipped.status_code == 200 and shipped.json()["status"] == "shipping"
    assert (await client.get("/api/v1/orders/mine", headers=customer_headers)).json()[0]["status"] == "shipping"
    completed = await client.post(f"/api/v1/orders/{order_id}/complete", headers=admin)
    assert completed.status_code == 200 and completed.json()["status"] == "completed"
    assert (await client.get("/api/v1/orders/mine", headers=customer_headers)).json()[0]["status"] == "completed"
