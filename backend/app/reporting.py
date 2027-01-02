"""Operational data shared by the admin dashboard and the Sheets export."""
from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import case, func, select
from app.store_visits import StoreVisit

from app.core.database import get_db
from app.core.config import settings
from app.modules.auth.deps import get_current_user, require_permission
from app.modules.orders.models import Order, OrderItem
from app.modules.orders.service import list_order_products
from app.modules.users.models import User

router = APIRouter()


def is_demo_order(code: str, note: str | None) -> bool:
    return code.startswith("DEMO-") or (code.startswith("WC-") and note == "WooCommerce (demo)")


@router.get("/reports/revenue")
async def revenue(start: date | None = None, end: date | None = None,
                  source: Literal["all", "demo", "live"] = "all",
                  _: User = Depends(require_permission("finance", "view")), db=Depends(get_db)):
    if start and end and start > end:
        raise HTTPException(422, "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.")
    local = timezone(timedelta(hours=7))
    query = select(Order.completed_at, Order.total_amount, Order.order_code, Order.note).where(
        Order.status == "completed", Order.completed_at.is_not(None))
    if start:
        query = query.where(Order.completed_at >= datetime.combine(start, time.min, local).astimezone(timezone.utc))
    if end:
        query = query.where(Order.completed_at <= datetime.combine(end, time.max, local).astimezone(timezone.utc))
    days = {}
    total = Decimal("0")
    count = 0
    for completed, amount, code, note in await db.execute(query.order_by(Order.completed_at.desc())):
        if source != "all" and is_demo_order(code, note) != (source == "demo"):
            continue
        day = (completed if completed.tzinfo else completed.replace(tzinfo=timezone.utc)).astimezone(local).date()
        row = days.setdefault(day, dict(day=day, orders=0, amount=Decimal("0")))
        row["orders"] += 1
        row["amount"] += amount
        total += amount
        count += 1
    return dict(total=total, orders=count, days=list(days.values()))


async def snapshot(db):
    lines = []
    customers = {}
    purchases = defaultdict(set)
    rows = await db.execute(select(Order, OrderItem).join(OrderItem, OrderItem.order_id == Order.id)
                            .order_by(Order.id, OrderItem.position))
    for order, item in rows:
        demo = is_demo_order(order.order_code, order.note)
        source = "Thử nghiệm" if demo else "Vận hành"
        channel = "Website" if order.shipping_weight_grams is not None else "Nội bộ"
        if order.order_code.startswith("WC-"):
            channel = "WooCommerce"
        lines.append(dict(order=order.order_code, sku=item.sku, name=item.product_name, status=order.status,
                          quantity=float(item.quantity), amount=float(item.line_total), source=source,
                          channel=channel, created=order.created_at.isoformat(),
                          completed=order.completed_at.isoformat() if order.completed_at else ""))
        if order.status != "completed":
            continue
        identity = (source, order.customer_user_id and f"user:{order.customer_user_id}" or
                    order.customer_phone or f"order:{order.id}")
        customer = customers.setdefault(identity, dict(name=order.customer_name, source=source, gift=False))
        customer["gift"] |= item.sku.startswith(("MCT-QUA-", "MCT-COMBO-"))
        purchases[identity].add(order.id)

    crm = [{**row, "orders": len(purchases[key]), "segment": "Quay lại" if len(purchases[key]) > 1 else "Mới"}
           for key, row in customers.items()]
    point = settings.reorder_point
    stock = [dict(sku=p.sku, name=p.name, available=float(p.available_quantity), threshold=float(point),
                  low=p.available_quantity <= point) for p in await list_order_products(db)]
    counts = await db.execute(select(StoreVisit.channel, StoreVisit.demo, func.count(),
                              func.sum(case((StoreVisit.converted.is_(True), 1), else_=0)))
                              .group_by(StoreVisit.channel, StoreVisit.demo))
    traffic = [dict(channel=channel, source="Thử nghiệm" if demo else "Vận hành",
                    sessions=count, converted=purchases) for channel, demo, count, purchases in counts]
    return dict(lines=lines, customers=crm, stock=stock, traffic=traffic)


@router.get("/reports/shop")
async def shop_report(user: User = Depends(get_current_user), db=Depends(get_db)):
    if user.role.code != "super_admin":
        raise HTTPException(403, "Chỉ quản trị viên được xem báo cáo tổng hợp.")
    return await snapshot(db)
