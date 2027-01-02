"""Import mọi model để Alembic và create_all nhìn thấy. Thêm module mới thì thêm 1 dòng ở đây."""
from app.core.base import Base
from app.modules.audit.models import AuditLog
from app.modules.batches.models import (
    ProductionBatch,
    ProductionBatchItem,
    ProductionBatchStageLog,
    SubstrateFormula,
    SubstrateFormulaItem,
)
from app.modules.contact.models import ContactMessage
from app.modules.ecom_catalog.models import ComboItem, EcomProduct, ProductImage, ProductVariant
from app.modules.inventory.models import InventoryLot, StockMovement
from app.modules.iot_bridge.models import IotBatchSnapshot
from app.modules.orders.models import Order, OrderItem, OrderLotAllocation
from app.modules.products.models import Product, ProductCategory
from app.modules.users.models import Role, RolePermission, User
from app.modules.warehouses.models import Bin, Warehouse
from app.store_visits import StoreVisit

__all__ = [
    "StoreVisit",
    "Base",
    "AuditLog",
    "SubstrateFormula",
    "SubstrateFormulaItem",
    "ProductionBatch",
    "ProductionBatchItem",
    "ProductionBatchStageLog",
    "Role",
    "RolePermission",
    "User",
    "Warehouse",
    "Bin",
    "Product",
    "ProductCategory",
    "EcomProduct",
    "ProductImage",
    "ProductVariant",
    "ComboItem",
    "ContactMessage",
    "InventoryLot",
    "StockMovement",
    "IotBatchSnapshot",
    "Order",
    "OrderItem",
    "OrderLotAllocation",
]
