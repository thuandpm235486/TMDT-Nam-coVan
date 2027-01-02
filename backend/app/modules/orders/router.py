from fastapi import APIRouter, Depends, Request, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal
from datetime import timedelta
from decimal import Decimal
from uuid import UUID
from sqlalchemy import update
from app.store_visits import StoreVisit
import jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.request import client_ip
from app.modules.auth.deps import bearer, get_current_user, require_permission
from fastapi.security import HTTPAuthorizationCredentials
from app.modules.orders import service
from app.modules.orders.schemas import OrderActionIn, OrderIn, OrderOut, OrderProductOption, ShipOrderIn
from app.modules.users.models import User
from app.modules.ecom_catalog.models import EcomProduct, ProductVariant
from app.modules.products.models import Product, ProductCategory
from app.core.config import settings
from app.core.security import create_token, decode_token
from app.modules.orders.schemas import OrderItemIn
from app.modules.orders.models import Order, OrderItem, ORDER_STATUS_LABELS
from app.modules.orders.shipping import (BASE_FEE, CARRIERS, ETA_MAX_DAYS, ETA_MIN_DAYS,
    MAX_TOTAL_WEIGHT_GRAMS, SHIPPING_LABEL, SHIPPING_METHOD, estimate_shipping)

router = APIRouter(prefix="/orders", tags=["orders"])
M = "orders"


@router.get("/shipping-options")
async def shipping_options():
    return [{"code": SHIPPING_METHOD, "label": SHIPPING_LABEL, "fee": BASE_FEE,
             "eta_min_days": ETA_MIN_DAYS, "eta_max_days": ETA_MAX_DAYS}]


@router.get("/shipping-carriers")
async def shipping_carriers(_: User = Depends(require_permission(M, "ship"))):
    return [{"code": code, "label": label} for code, label in CARRIERS.items()]


async def optional_customer(creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: AsyncSession = Depends(get_db)) -> User | None:
    if not creds:
        return None
    return await get_current_user(creds, db)


@router.get("/mine")
async def my_orders(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    orders = (await db.scalars(select(Order).where(Order.customer_user_id == user.id).order_by(Order.id.desc()).limit(100))).all()
    if not orders:
        return []
    items = (await db.scalars(select(OrderItem).where(OrderItem.order_id.in_([o.id for o in orders])).order_by(OrderItem.position))).all()
    product_ids = {item.product_id for item in items}
    images = {}
    if product_ids:
        rows = (await db.execute(select(ProductVariant.product_id, EcomProduct.images)
            .join(EcomProduct, EcomProduct.id == ProductVariant.ecom_product_id)
            .where(ProductVariant.product_id.in_(product_ids))
            .order_by(EcomProduct.is_published.desc(), EcomProduct.id.desc()))).all()
        for product_id, product_images in rows:
            if product_images and product_id not in images:
                images[product_id] = product_images[0]
    grouped = {}
    for item in items:
        grouped.setdefault(item.order_id, []).append({"name": item.product_name, "sku": item.sku,
            "quantity": str(item.quantity), "line_total": str(item.line_total), "image": images.get(item.product_id)})
    return [{"order_code": order.order_code, "status": order.status,
             "status_label": ORDER_STATUS_LABELS.get(order.status, order.status),
             "shipping_method": order.shipping_method,
             "shipping_label": SHIPPING_LABEL if order.shipping_weight_grams is not None else ("Giao hàng" if order.shipping_method else None),
             "shipping_fee_estimate": str(order.shipping_fee_estimate) if order.shipping_fee_estimate is not None else None,
             "shipping_weight_grams": order.shipping_weight_grams,
             "shipping_weight_estimated": order.shipping_weight_estimated,
             "shipping_eta_min_days": order.shipping_eta_min_days,
             "shipping_eta_max_days": order.shipping_eta_max_days,
             "shipping_carrier_label": CARRIERS.get(order.shipping_carrier),
             "total_amount": str(order.total_amount), "created_at": order.created_at.isoformat(),
             "items": grouped.get(order.id, [])} for order in orders]


@router.post("/mine/{order_code}/cancel", status_code=204)
async def cancel_my_order(order_code: str, request: Request, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    order = await db.scalar(select(Order).where(Order.order_code == order_code, Order.customer_user_id == user.id).with_for_update())
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng")
    if order.status != "pending":
        raise HTTPException(422, "Chỉ có thể tự hủy đơn hàng đang chờ xác nhận")
    await service.cancel_order(db, user, order.id, OrderActionIn(note="Khách hàng hủy đơn"), client_ip(request))


class CheckoutItem(BaseModel):
    variant_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=99)


class ShippingQuoteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[CheckoutItem] = Field(min_length=1, max_length=30)


async def checkout_variants(db: AsyncSession, items: list[CheckoutItem]) -> dict[int, ProductVariant]:
    ids = [item.variant_id for item in items]
    if len(ids) != len(set(ids)):
        raise HTTPException(422, "Quy cách sản phẩm bị trùng")
    variants = (await db.scalars(
        select(ProductVariant).join(EcomProduct).join(ProductCategory)
        .where(ProductVariant.id.in_(ids), ProductVariant.is_active.is_(True),
               EcomProduct.is_published.is_(True), ProductCategory.is_active.is_(True))
    )).all()
    if len(variants) != len(ids):
        raise HTTPException(422, "Một sản phẩm không còn bán. Vui lòng cập nhật giỏ hàng.")
    if len({v.product_id for v in variants}) != len(variants):
        raise HTTPException(422, "Giỏ hàng có quy cách trùng hàng hóa")
    return {v.id: v for v in variants}


def quote_for_items(items: list[CheckoutItem], variants: dict[int, ProductVariant]) -> dict:
    quote = estimate_shipping((variants[item.variant_id].weight_grams, item.quantity) for item in items)
    if quote["total_weight_grams"] > MAX_TOTAL_WEIGHT_GRAMS:
        raise HTTPException(422, "Đơn hàng quá nặng để tính phí tự động. Vui lòng liên hệ cửa hàng.")
    return quote


@router.post("/shipping-quote")
async def shipping_quote(body: ShippingQuoteIn, db: AsyncSession = Depends(get_db)):
    variants = await checkout_variants(db, body.items)
    return quote_for_items(body.items, variants)


class ReceiptCancelIn(BaseModel):
    token: str = Field(min_length=1, max_length=2048)


@router.post("/receipt/{order_code}/cancel", status_code=204)
async def cancel_from_receipt(order_code: str, body: ReceiptCancelIn, request: Request, db: AsyncSession = Depends(get_db)):
    try:
        claims = decode_token(body.token)
        if claims.get("type") != "order_cancel":
            raise ValueError("Invalid token type")
        order_id = int(claims["sub"])
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        raise HTTPException(403, "Quyền hủy đơn không hợp lệ hoặc đã hết hạn")
    order = await db.scalar(select(Order).where(Order.id == order_id, Order.order_code == order_code).with_for_update())
    if order is None:
        raise HTTPException(404, "Không tìm thấy đơn hàng")
    if order.status != "pending":
        raise HTTPException(422, "Chỉ có thể tự hủy đơn hàng đang chờ xác nhận")
    actor = await db.get(User, order.customer_user_id or order.created_by_id)
    if actor is None:
        raise HTTPException(503, "Không thể xử lý hủy đơn hàng")
    await service.cancel_order(db, actor, order.id, OrderActionIn(note="Khách hàng hủy đơn từ trang đặt hàng"), client_ip(request))


class CheckoutIn(BaseModel):
    visit_id: UUID | None = None
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    customer_name: str = Field(min_length=2, max_length=255)
    customer_phone: str = Field(min_length=8, max_length=30)
    shipping_address: str = Field(min_length=5, max_length=500)
    payment: Literal["cod", "transfer_demo"]
    shipping_method: Literal["standard"] = "standard"
    quoted_shipping_fee: int | None = Field(default=None, ge=0)
    quoted_product_total: Decimal | None = Field(default=None, ge=0, max_digits=18, decimal_places=2)
    items: list[CheckoutItem] = Field(min_length=1, max_length=30)


@router.post("/checkout", status_code=201)
async def checkout(body: CheckoutIn, request: Request, db: AsyncSession = Depends(get_db), customer: User | None = Depends(optional_customer)):
    by_id = await checkout_variants(db, body.items)
    shipping = quote_for_items(body.items, by_id)
    product_total = sum((by_id[item.variant_id].retail_price * item.quantity for item in body.items), Decimal("0"))
    if ((body.quoted_shipping_fee is not None and body.quoted_shipping_fee != shipping["fee"]) or
        (body.quoted_product_total is not None and body.quoted_product_total != product_total)):
        raise HTTPException(409, "Giá hoặc phí giao hàng đã thay đổi. Vui lòng cập nhật lại sản phẩm trước khi đặt hàng.")
    actor = await db.scalar(select(User).where(User.email == settings.first_admin_email))
    if actor is None:
        raise HTTPException(503, "Chưa cấu hình tài khoản xử lý đơn hàng")
    if body.visit_id:
        await db.execute(update(StoreVisit).where(StoreVisit.id == str(body.visit_id)).values(converted=True))
    order = await service.create_order(db, actor, OrderIn(
        customer_name=body.customer_name, customer_phone=body.customer_phone,
        shipping_address=body.shipping_address,
        note=("Thanh toán khi nhận hàng (COD)" if body.payment == "cod" else "Chuyển khoản giả lập, chưa thanh toán")
             + f"; {shipping['label']}, phí dự kiến {shipping['fee']:,} đ",
        items=[OrderItemIn(product_id=by_id[i.variant_id].product_id, quantity=i.quantity,
                           unit_price=by_id[i.variant_id].retail_price) for i in body.items],
    ), client_ip(request), customer_user_id=customer.id if customer else None,
       shipping_method=body.shipping_method, shipping_fee_estimate=Decimal(shipping["fee"]), reserve_stock=True,
       shipping_weight_grams=shipping["total_weight_grams"], shipping_weight_estimated=shipping["weight_estimated"],
       shipping_eta_min_days=shipping["eta_min_days"], shipping_eta_max_days=shipping["eta_max_days"])
    return {
        "order_code": order.order_code, "total_amount": str(order.total_amount),
        "cancel_token": create_token(order.id, "order_cancel", timedelta(hours=24)),
        "shipping_method": order.shipping_method, "shipping_label": shipping["label"],
        "shipping_fee_estimate": str(order.shipping_fee_estimate),
        "shipping_weight_grams": order.shipping_weight_grams, "shipping_weight_estimated": order.shipping_weight_estimated,
        "shipping_eta_min_days": order.shipping_eta_min_days, "shipping_eta_max_days": order.shipping_eta_max_days,
        "customer_name": order.customer_name, "customer_phone": order.customer_phone,
        "shipping_address": order.shipping_address, "created_at": order.created_at.isoformat(),
        "items": [{"name": item.product_name, "sku": item.sku, "quantity": str(item.quantity),
                   "unit_price": str(item.unit_price), "line_total": str(item.line_total)} for item in order.items],
    }


@router.get("/products", response_model=list[OrderProductOption])
async def list_order_products(
    actor: User = Depends(require_permission(M, "view")),
    db: AsyncSession = Depends(get_db),
):
    if actor.role.code == "sales_cs":
        products = await db.scalars(select(Product).join(ProductVariant, ProductVariant.product_id == Product.id)
            .join(EcomProduct, EcomProduct.id == ProductVariant.ecom_product_id)
            .join(ProductCategory, ProductCategory.id == EcomProduct.category_id)
            .where(Product.is_active.is_(True), Product.product_type == "finished_good",
                   ProductVariant.is_active.is_(True), EcomProduct.is_published.is_(True),
                   ProductCategory.is_active.is_(True)).distinct().order_by(Product.sku))
        return [OrderProductOption(id=p.id, sku=p.sku, name=p.name, unit=p.unit) for p in products]
    return await service.list_order_products(db)


def staff_order(order: OrderOut, actor: User) -> OrderOut:
    if actor.role.code == "sales_cs":
        for item in order.items:
            item.allocations = []
    return order


@router.get("", response_model=list[OrderOut])
async def list_orders(
    status: str | None = None,
    actor: User = Depends(require_permission(M, "view")),
    db: AsyncSession = Depends(get_db),
):
    return [staff_order(o, actor) for o in await service.list_orders(db, status=status)]


@router.get("/{order_id}", response_model=OrderOut)
async def get_order(
    order_id: int,
    actor: User = Depends(require_permission(M, "view")),
    db: AsyncSession = Depends(get_db),
):
    return staff_order(await service.get_order(db, order_id), actor)


@router.post("", response_model=OrderOut, status_code=201)
async def create_order(
    body: OrderIn,
    request: Request,
    actor: User = Depends(require_permission(M, "create")),
    db: AsyncSession = Depends(get_db),
):
    if actor.role.code == "sales_cs":
        if body.order_type != "b2c":
            raise HTTPException(403, "Nhân viên bán hàng chỉ được tạo đơn bán lẻ")
        rows = (await db.execute(select(ProductVariant.product_id, ProductVariant.retail_price)
            .join(EcomProduct).join(ProductCategory)
            .where(ProductVariant.product_id.in_([item.product_id for item in body.items]),
                   ProductVariant.is_active.is_(True), EcomProduct.is_published.is_(True),
                   ProductCategory.is_active.is_(True)))).all()
        prices = {}
        for product_id, retail_price in rows:
            prices.setdefault(product_id, set()).add(retail_price)
        if any(item.unit_price not in prices.get(item.product_id, set()) for item in body.items):
            raise HTTPException(403, "Đơn giá phải khớp với giá sản phẩm đang bán")
    return staff_order(await service.create_order(db, actor, body, client_ip(request)), actor)


@router.post("/{order_id}/confirm", response_model=OrderOut)
async def confirm_order(
    order_id: int,
    body: OrderActionIn,
    request: Request,
    actor: User = Depends(require_permission(M, "update")),
    db: AsyncSession = Depends(get_db),
):
    return staff_order(await service.confirm_order(db, actor, order_id, body, client_ip(request)), actor)


@router.post("/{order_id}/ship", response_model=OrderOut)
async def ship_order(
    order_id: int,
    body: ShipOrderIn,
    request: Request,
    actor: User = Depends(require_permission(M, "ship")),
    db: AsyncSession = Depends(get_db),
):
    return await service.ship_order(db, actor, order_id, body, client_ip(request))


@router.post("/{order_id}/complete", response_model=OrderOut)
async def complete_order(
    order_id: int,
    request: Request,
    actor: User = Depends(require_permission(M, "update")),
    db: AsyncSession = Depends(get_db),
):
    return staff_order(await service.complete_order(db, actor, order_id, client_ip(request)), actor)


@router.post("/{order_id}/cancel", response_model=OrderOut)
async def cancel_order(
    order_id: int,
    body: OrderActionIn,
    request: Request,
    actor: User = Depends(require_permission(M, "cancel")),
    db: AsyncSession = Depends(get_db),
):
    return await service.cancel_order(db, actor, order_id, body, client_ip(request))


@router.delete("/{order_id}", status_code=204)
async def delete_order(
    order_id: int,
    request: Request,
    actor: User = Depends(require_permission(M, "delete")),
    db: AsyncSession = Depends(get_db),
):
    await service.delete_order(db, actor, order_id, client_ip(request))
