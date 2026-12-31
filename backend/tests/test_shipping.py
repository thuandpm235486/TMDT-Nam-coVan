from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select

from app.core.config import settings
from app.modules.ecom_catalog.models import EcomProduct, ProductVariant
from app.modules.inventory.models import InventoryLot
from app.modules.orders.shipping import estimate_shipping
from app.modules.products.models import Product, ProductCategory
from app.modules.users.models import User
from app.modules.warehouses.models import Warehouse
from tests.conftest import ADMIN, auth_headers


@pytest.mark.parametrize("weight,quantity,fee", [(100, 1, 30000), (500, 2, 30000), (501, 2, 35000), (500, 3, 35000), (500, 4, 40000)])
def test_shipping_fee_boundaries(weight, quantity, fee):
    assert estimate_shipping([(weight, quantity)])["fee"] == fee


@pytest.mark.asyncio
@pytest.mark.parametrize("selected_carrier,expected_label", [
    ("ghn", "Giao Hàng Nhanh (GHN)"),
    ("ghtk", "Giao Hàng Tiết Kiệm (GHTK)"),
])
async def test_shipping_estimates_and_manual_carrier(client, session_factory, monkeypatch, selected_carrier, expected_label):
    monkeypatch.setattr(settings, "first_admin_email", ADMIN[0])
    customer = {"email": "ship-customer@example.com", "full_name": "Khách hàng", "password": "Password123"}
    assert (await client.post("/api/v1/auth/register", json=customer)).status_code == 201
    async with session_factory() as db:
        actor = await db.scalar(select(User).where(User.email == ADMIN[0]))
        category = ProductCategory(code="SHIP-TEST", name="Nấm")
        warehouse = Warehouse(code="SHIP-TEST", name="Kho", kind="finished_goods_cold")
        db.add_all([category, warehouse]); await db.flush()
        product = Product(sku="SHIP-TEST", name="Nấm", category_id=category.id, unit="hộp", product_type="finished_good")
        listing = EcomProduct(category_id=category.id, slug="ship-test", name="Nấm", is_published=True)
        db.add_all([product, listing]); await db.flush()
        variant = ProductVariant(ecom_product_id=listing.id, product_id=product.id, pack_label="Hộp", weight_grams=600, retail_price=Decimal("120000"))
        db.add(variant)
        db.add(InventoryLot(lot_code="SHIP-TEST", product_id=product.id, warehouse_id=warehouse.id,
                            initial_quantity=10, quantity_on_hand=10, reserved_quantity=0,
                            received_date=date.today(), created_by_id=actor.id))
        await db.commit()
        variant_id = variant.id

    payload = {"items": [{"variant_id": variant_id, "quantity": 2}]}
    quote = await client.post("/api/v1/orders/shipping-quote", json=payload)
    assert quote.status_code == 200
    assert quote.json()["total_weight_grams"] == 1200 and quote.json()["fee"] == 35000
    assert quote.json()["weight_estimated"] is False
    three = (await client.post("/api/v1/orders/shipping-quote", json={"items": [{"variant_id": variant_id, "quantity": 3}]})).json()
    assert three["total_weight_grams"] == 1800 and three["fee"] == 40000

    login = await client.post("/api/v1/auth/login", headers={"X-Session-Scope": "store"},
                              json={"email": customer["email"], "password": customer["password"]})
    cust = {"Authorization": f"Bearer {login.json()['access_token']}"}
    body = {**payload, "customer_name": "Khách hàng", "customer_phone": "0123456789", "shipping_address": "123 Test Street",
            "payment": "cod", "quoted_shipping_fee": 35000, "quoted_product_total": "240000"}
    assert (await client.post("/api/v1/orders/checkout", headers=cust, json={**body, "quoted_shipping_fee": 1})).status_code == 409
    created = await client.post("/api/v1/orders/checkout", headers=cust, json=body)
    assert created.status_code == 201
    assert Decimal(created.json()["shipping_fee_estimate"]) == 35000
    mine = (await client.get("/api/v1/orders/mine", headers=cust)).json()[0]
    assert mine["shipping_weight_grams"] == 1200 and mine["shipping_carrier_label"] is None
    assert mine["shipping_eta_min_days"] == 2 and mine["shipping_eta_max_days"] == 4

    async with session_factory() as db:
        variant = await db.get(ProductVariant, variant_id)
        variant.weight_grams = 0
        await db.commit()
    fallback = (await client.post("/api/v1/orders/shipping-quote", json=payload)).json()
    assert fallback["weight_estimated"] is True and fallback["total_weight_grams"] == 1000 and fallback["fee"] == 30000
    assert (await client.get("/api/v1/orders/mine", headers=cust)).json()[0]["shipping_weight_grams"] == 1200

    sales = await auth_headers(client, "banhang@mocchithao.example.com")
    admin = await auth_headers(client, ADMIN[0], ADMIN[1])
    assert (await client.get("/api/v1/orders/shipping-carriers", headers=sales)).status_code == 403
    carriers = await client.get("/api/v1/orders/shipping-carriers", headers=admin)
    assert {entry["code"] for entry in carriers.json()} == {"ghn", "ghtk"}
    order = next(o for o in (await client.get("/api/v1/orders", headers=admin)).json() if o["order_code"] == created.json()["order_code"])
    order_id = order["id"]
    assert (await client.post(f"/api/v1/orders/{order_id}/confirm", headers=admin, json={})).status_code == 200
    assert (await client.post(f"/api/v1/orders/{order_id}/ship", headers=admin, json={})).status_code == 422
    assert (await client.post(f"/api/v1/orders/{order_id}/ship", headers=admin, json={"carrier": "invalid"})).status_code == 422
    assert (await client.post(f"/api/v1/orders/{order_id}/ship", headers=sales, json={"carrier": "ghn"})).status_code == 403
    shipped = await client.post(f"/api/v1/orders/{order_id}/ship", headers=admin, json={"carrier": selected_carrier})
    assert shipped.status_code == 200 and shipped.json()["status"] == "shipping"
    assert shipped.json()["shipping_carrier_label"] == expected_label
    mine = (await client.get("/api/v1/orders/mine", headers=cust)).json()[0]
    assert mine["shipping_carrier_label"] == expected_label and mine["shipping_weight_grams"] == 1200
