import base64
import hashlib
import hmac
import json
from datetime import date

from sqlalchemy import select, func

from app.core.config import settings
from app.modules.inventory.models import InventoryLot
from app.modules.orders.models import Order
from app.modules.products.models import Product
from app.modules.ecom_catalog.models import ProductVariant
from app.modules.users.models import User
from app.modules.warehouses.models import Warehouse
from app.seed_sp2 import seed_sp2_catalog
from app.store_visits import StoreVisit
from tests.conftest import ADMIN, auth_headers


async def test_woo_replay_checkout_capacity_and_release(client, session_factory, monkeypatch):
    monkeypatch.setenv("WOO_WEBHOOK_SECRET", "test-fixture")
    monkeypatch.setattr(settings, "first_admin_email", ADMIN[0])
    sku = "MCT-TRA-20"
    async with session_factory() as db:
        await seed_sp2_catalog(db)
        pid = await db.scalar(select(Product.id).where(Product.sku == sku))
        variant = await db.scalar(select(ProductVariant.id).where(ProductVariant.product_id == pid))
        actor = await db.scalar(select(User.id).where(User.email == ADMIN[0]))
        wh = Warehouse(code="T", name="Test", kind="finished_goods_cold")
        db.add(wh)
        await db.flush()
        db.add(InventoryLot(lot_code="T", product_id=pid, warehouse_id=wh.id, quantity_on_hand=3,
                            initial_quantity=3, created_by_id=actor, received_date=date.today()))
        await db.commit()

    async def webhook(status, signed=True):
        raw = json.dumps(dict(id=81, currency="VND", status=status, billing={"first_name":"Demo"},
                              line_items=[dict(sku=sku, quantity=2, total="240000")])).encode()
        signature = base64.b64encode(hmac.digest(b"test-fixture", raw, hashlib.sha256)).decode()
        return await client.post("/api/v1/integrations/woocommerce/orders", content=raw,
                                 headers={"X-WC-Webhook-Signature": signature if signed else "bad"})

    assert (await webhook("processing", False)).status_code == 401
    for _ in range(2):
        assert (await webhook("processing")).status_code == 200
    async with session_factory() as db:
        assert await db.scalar(select(func.count(Order.id))) == 1
        assert await db.scalar(select(InventoryLot.reserved_quantity)) == 2
    visit = dict(id="f97c3c81-0804-48f4-a5e0-fc62279a50bc", channel="email")
    for _ in range(2):
        assert (await client.post("/api/v1/store/visit", json=visit)).status_code == 204
    checkout = dict(visit_id=visit["id"], customer_name="Khách thử", customer_phone="0000000000", shipping_address="123 Test",
                    payment="cod", items=[dict(variant_id=variant, quantity=2)])
    assert (await client.post("/api/v1/orders/checkout", json=checkout)).status_code == 422
    async with session_factory() as db:
        assert await db.scalar(select(StoreVisit.converted)) is False
    for _ in range(2):
        assert (await webhook("cancelled")).json()["status"] == "cancelled"
    receipt = (await client.post("/api/v1/orders/checkout", json=checkout)).json()
    assert (await client.post("/api/v1/orders/receipt/" + receipt["order_code"] + "/cancel",
                              json={"token": receipt["cancel_token"]})).status_code == 204
    async with session_factory() as db:
        assert await db.scalar(select(InventoryLot.reserved_quantity)) == 0
        assert await db.scalar(select(func.count(Order.id))) == 2
        assert await db.scalar(select(func.count(StoreVisit.id))) == 1
        assert await db.scalar(select(StoreVisit.converted)) is True
    staff = await auth_headers(client, "kho@mocchithao.example.com")
    assert (await client.get("/api/v1/reports/shop", headers=staff)).status_code == 403
