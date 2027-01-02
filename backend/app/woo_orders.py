"""Signed order.created/order.updated events from a single WooCommerce shop."""
import base64
import hashlib
import hmac
import os
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.modules.orders import service
from app.modules.orders.models import Order, OrderItem
from app.modules.orders.schemas import OrderActionIn, OrderIn, OrderItemIn
from app.modules.products.models import Product
from app.modules.users.models import User

router = APIRouter()


class Line(BaseModel):
    sku: str = Field(min_length=1, max_length=50)
    quantity: int = Field(gt=0)
    total: Decimal = Field(ge=0, decimal_places=2, max_digits=14)


class Address(BaseModel):
    first_name: str = ""
    last_name: str = ""
    phone: str = ""
    address_1: str = ""
    address_2: str = ""
    city: str = ""


class Event(BaseModel):
    id: int = Field(gt=0, le=2**63-1)
    currency: Literal["VND"]
    status: str
    billing: Address
    shipping: Address = Field(default_factory=Address)
    line_items: list[Line] = Field(min_length=1)


@router.post("/integrations/woocommerce/orders")
async def woo_order(request: Request, db=Depends(get_db)):
    secret = os.getenv("WOO_WEBHOOK_SECRET")
    if not secret:
        raise HTTPException(503, "Webhook chưa cấu hình")
    raw = await request.body()
    # WooCommerce sends a form ping when enabling a webhook. It has no business effect.
    if request.headers.get("content-type", "").startswith("application/x-www-form-urlencoded"):
        return {"received": True}
    signature = base64.b64encode(hmac.digest(secret.encode(), raw, hashlib.sha256)).decode()
    if not hmac.compare_digest(signature.encode(), request.headers.get("x-wc-webhook-signature", "").encode()):
        raise HTTPException(401, "Chữ ký không hợp lệ")
    try:
        event = Event.model_validate_json(raw)
    except ValidationError:
        raise HTTPException(422, "Dữ liệu đơn hoặc tiền tệ không hợp lệ")
    if event.status not in {"pending", "processing", "on-hold", "cancelled", "failed"}:
        return {"ignored": True}
    async with db.begin():
        async with AsyncSession(bind=await db.connection(), expire_on_commit=False,
                                join_transaction_mode="create_savepoint") as work:
            return await apply_event(work, event)


async def apply_event(db, event):
    code = f"WC-{event.id}"
    cancelled = event.status in {"cancelled", "failed"}
    if db.get_bind().dialect.name == "postgresql":
        await db.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": event.id})
    order = await db.scalar(select(Order).where(Order.order_code == code).with_for_update())
    actor = await db.scalar(select(User).where(User.email == settings.first_admin_email))
    if not actor:
        raise HTTPException(503, "Chưa cấu hình người xử lý đơn")
    if order is not None and not cancelled and order.status != "cancelled":
        saved = (await db.execute(select(OrderItem.sku, OrderItem.quantity, OrderItem.line_total)
                                  .where(OrderItem.order_id == order.id))).all()
        if sorted(map(tuple, saved)) != sorted((i.sku, i.quantity, i.total) for i in event.line_items):
            raise HTTPException(409, "Dòng hàng đã thay đổi. Hãy hủy đơn cũ và tạo đơn mới.")
    if order is None:
        items = []
        for line in event.line_items:
            product = await db.scalar(select(Product).where(Product.sku == line.sku))
            if not product:
                raise HTTPException(422, f"SKU chưa ánh xạ: {line.sku}")
            price = (line.total / line.quantity).quantize(Decimal("0.01"))
            if price * line.quantity != line.total:
                raise HTTPException(422, "Đơn giá sau giảm giá vượt độ chính xác hỗ trợ")
            items.append(OrderItemIn(product_id=product.id, quantity=line.quantity, unit_price=price))
        billing = event.billing
        ship = event.shipping if event.shipping.address_1 else billing
        try:
            body = OrderIn(customer_name=" ".join(filter(None, [billing.first_name, billing.last_name])) or "Khách WooCommerce",
                           customer_phone=billing.phone, shipping_address=", ".join(filter(None, [ship.address_1, ship.address_2, ship.city])),
                           items=items,
                           note="WooCommerce (demo)" if settings.store_demo_orders else "WooCommerce")
        except ValidationError:
            raise HTTPException(422, "Thông tin khách hoặc dòng hàng không hợp lệ")
        order = await service.create_order(db, actor, body, None, reserve_stock=not cancelled,
                                           explicit_code=code)
    if cancelled and order.status != "cancelled":
        order = await service.cancel_order(db, actor, order.id, OrderActionIn(), None)
    return {"order_code": code, "status": order.status}
