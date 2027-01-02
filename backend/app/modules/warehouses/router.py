from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from app.modules.orders.models import Order, OrderItem, OrderLotAllocation
from app.modules.orders.service import ship_order
from app.modules.orders.schemas import ShipOrderIn
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.request import client_ip
from app.modules.auth.deps import require_permission
from app.modules.users.models import User
from app.modules.warehouses import service
from app.modules.warehouses.schemas import BinIn, BinOut, WarehouseIn, WarehouseOut

router = APIRouter(prefix="/warehouses", tags=["warehouses"])
M = "warehouse"  # tên module trong bảng quyền


@router.get("/dispatch")
async def dispatch_queue(_: User = Depends(require_permission(M, "dispatch")), db: AsyncSession = Depends(get_db)):
    rows = await db.execute(select(Order.id, Order.order_code, OrderItem.sku, OrderItem.unit,
                                   OrderLotAllocation.lot_code, OrderLotAllocation.quantity)
        .join(OrderItem, OrderItem.order_id == Order.id)
        .join(OrderLotAllocation, OrderLotAllocation.order_item_id == OrderItem.id)
        .where(Order.status == "confirmed", OrderLotAllocation.status == "reserved")
        .order_by(Order.id, OrderItem.position, OrderLotAllocation.id))
    tickets = {}
    for oid, code, sku, unit, lot, qty in rows:
        ticket = tickets.setdefault(oid, dict(id=oid, code=code, lines=[]))
        ticket["lines"].append(dict(sku=sku, lot=lot, quantity=qty, unit=unit))
    return list(tickets.values())


@router.post("/dispatch/{order_id}", status_code=204)
async def dispatch(order_id: int, body: ShipOrderIn, request: Request,
                   actor: User = Depends(require_permission(M, "dispatch")), db: AsyncSession = Depends(get_db)):
    await ship_order(db, actor, order_id, body, client_ip(request))


@router.get("", response_model=list[WarehouseOut])
async def list_warehouses(_: User = Depends(require_permission(M, "view")), db: AsyncSession = Depends(get_db)):
    return await service.list_warehouses(db)


@router.post("", response_model=WarehouseOut, status_code=201)
async def create_warehouse(body: WarehouseIn, request: Request,
                           actor: User = Depends(require_permission(M, "create")),
                           db: AsyncSession = Depends(get_db)):
    return await service.create_warehouse(db, actor, body, client_ip(request))


@router.put("/{warehouse_id}", response_model=WarehouseOut)
async def update_warehouse(warehouse_id: int, body: WarehouseIn, request: Request,
                           actor: User = Depends(require_permission(M, "update")),
                           db: AsyncSession = Depends(get_db)):
    return await service.update_warehouse(db, actor, warehouse_id, body, client_ip(request))


@router.delete("/{warehouse_id}", status_code=204)
async def delete_warehouse(warehouse_id: int, request: Request,
                           actor: User = Depends(require_permission(M, "delete")),
                           db: AsyncSession = Depends(get_db)):
    await service.delete_warehouse(db, actor, warehouse_id, client_ip(request))


@router.get("/{warehouse_id}/bins", response_model=list[BinOut])
async def list_bins(warehouse_id: int, _: User = Depends(require_permission(M, "view")),
                    db: AsyncSession = Depends(get_db)):
    return await service.list_bins(db, warehouse_id)


@router.post("/{warehouse_id}/bins", response_model=BinOut, status_code=201)
async def create_bin(warehouse_id: int, body: BinIn, request: Request,
                     actor: User = Depends(require_permission(M, "create")),
                     db: AsyncSession = Depends(get_db)):
    return await service.create_bin(db, actor, warehouse_id, body, client_ip(request))


@router.put("/{warehouse_id}/bins/{bin_id}", response_model=BinOut)
async def update_bin(warehouse_id: int, bin_id: int, body: BinIn, request: Request,
                     actor: User = Depends(require_permission(M, "update")),
                     db: AsyncSession = Depends(get_db)):
    return await service.update_bin(db, actor, warehouse_id, bin_id, body, client_ip(request))


@router.delete("/{warehouse_id}/bins/{bin_id}", status_code=204)
async def delete_bin(warehouse_id: int, bin_id: int, request: Request,
                     actor: User = Depends(require_permission(M, "delete")),
                     db: AsyncSession = Depends(get_db)):
    await service.delete_bin(db, actor, warehouse_id, bin_id, client_ip(request))
