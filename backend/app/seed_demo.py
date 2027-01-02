"""python -m app.seed_demo — local development fixtures, in one transaction."""
import asyncio
from datetime import date, timedelta

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app import db_models  # register all ORM tables
from app.core.config import settings
from app.core.database import engine
from app.modules.ecom_catalog.models import ProductVariant
from app.modules.inventory.models import InventoryLot
from app.modules.inventory.schemas import ReceiveLotIn
from app.modules.inventory.service import receive_lot
from app.modules.orders import service
from app.modules.orders.models import Order
from app.modules.orders.schemas import OrderActionIn, OrderIn, OrderItemIn, ShipOrderIn
from app.modules.products.models import Product
from app.modules.users.models import User
from app.modules.warehouses.models import Bin, Warehouse
from app.seed_sp2 import SP2_PRODUCTS


async def populate(db):
    await db.execute(text("SELECT pg_advisory_xact_lock(20270101)"))
    actor = await db.scalar(select(User).where(User.email == settings.first_admin_email))
    wh = await db.scalar(select(Warehouse).where(Warehouse.code == "DEMO-TP"))
    if wh is None:
        wh = Warehouse(code="DEMO-TP", name="Kho thành phẩm thử nghiệm", kind="finished_goods_cold")
        db.add(wh)
        await db.flush()
    shelf = await db.scalar(select(Bin).where(Bin.warehouse_id == wh.id, Bin.code == "DEMO-A"))
    if shelf is None:
        shelf = Bin(warehouse_id=wh.id, code="DEMO-A")
        db.add(shelf)
        await db.flush()
    variants = {}
    for listing in SP2_PRODUCTS:
        for code, *_ in listing[-1]:
            sku = f"MCT-{code}"
            product, price = (await db.execute(select(Product, ProductVariant.retail_price)
                .join(ProductVariant, ProductVariant.product_id == Product.id)
                .where(Product.sku == sku))).one()
            variants[code] = (product.id, price)
            lot_code = f"DEMO-{sku}"
            if not await db.scalar(select(InventoryLot.id).where(InventoryLot.lot_code == lot_code)):
                await receive_lot(db, actor, ReceiveLotIn(product_id=product.id, warehouse_id=wh.id,
                    bin_id=shelf.id, lot_code=lot_code, quantity=8 if code == "QUA-TC" else 36,
                    expiry_date=date.today() + timedelta(days=365), note="Tồn kho thử nghiệm"), None)

    samples = [("NT-100", "A", "completed"), ("QUA-TC", "A", "completed"),
               ("TRA-20", "B", "completed"), ("TL-ZIP-100", "C", "shipping"),
               ("TRA-40", "D", "confirmed"), ("QUA-CC", "E", "cancelled"), ("NT-250", "F", "pending")]
    for index, (sku, buyer, status) in enumerate(samples, 1):
        code = f"DEMO-ORDER-{index:02}"
        if await db.scalar(select(Order.id).where(Order.order_code == code)):
            continue
        pid, price = variants[sku]
        if await db.scalar(select(InventoryLot.id).where(InventoryLot.product_id == pid,
                InventoryLot.warehouse_id != wh.id).limit(1)):
            raise ValueError(f"SKU {sku} có lô ngoài kho demo. Hãy dùng database thử riêng.")
        order = await service.create_order(db, actor, OrderIn(customer_name=f"Khách thử {buyer}",
            customer_phone=f"00000000{ord(buyer)}", note="Đơn thử nghiệm",
            items=[OrderItemIn(product_id=pid, unit_price=price, quantity=2)]), None, explicit_code=code)
        if status == "pending":
            continue
        await service.confirm_order(db, actor, order.id, OrderActionIn(), None)
        if status == "cancelled":
            await service.cancel_order(db, actor, order.id, OrderActionIn(), None)
        if status in ("shipping", "completed"):
            await service.ship_order(db, actor, order.id, ShipOrderIn(carrier="ghn"), None)
        if status == "completed":
            await service.complete_order(db, actor, order.id, None)


async def main():
    if not settings.seed_dev_users:
        raise SystemExit("Seed demo requires SEED_DEV_USERS=true")
    async with engine.begin() as conn:
        async with AsyncSession(bind=conn, expire_on_commit=False, join_transaction_mode="create_savepoint") as db:
            await populate(db)
            await db.commit()


if __name__ == "__main__":
    asyncio.run(main())
