from decimal import Decimal
from io import BytesIO
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from PIL import Image, UnidentifiedImageError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.request import client_ip
from app.modules.auth.deps import require_permission
from app.modules.ecom_catalog import service
from app.modules.ecom_catalog.schemas import (
    ComboItemIn,
    ComboItemOut,
    EcomCategoryOut,
    EcomProductFilter,
    EcomProductIn,
    EcomProductOut,
    EcomProductUpdate,
    VariantIn,
    VariantOut,
    VariantUpdate,
)
from app.modules.users.models import User
from app.modules.ecom_catalog.models import ProductImage

router = APIRouter(tags=["ecom-catalog"])
M = "ecom"
MAX_IMAGE_BYTES = 5 * 1024 * 1024
IMAGE_TYPES = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


@router.post("/admin/product-images", status_code=201)
async def upload_product_image(request: Request, _: User = Depends(require_permission(M, "update")),
                               db: AsyncSession = Depends(get_db)):
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_IMAGE_BYTES:
            raise HTTPException(413, "Ảnh không được lớn hơn 5 MB")
    try:
        with Image.open(BytesIO(data)) as image:
            media_type = IMAGE_TYPES.get(image.format)
            if not media_type or image.width * image.height > 20_000_000 or getattr(image, "is_animated", False):
                raise ValueError("unsupported image")
            image.verify()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Vui lòng chọn ảnh JPG, PNG hoặc WebP hợp lệ, không quá 20 triệu điểm ảnh")
    record = ProductImage(id=uuid4().hex, media_type=media_type, data=bytes(data))
    db.add(record)
    await db.commit()
    return {"url": f"/api/v1/product-images/{record.id}"}


@router.get("/product-images/{image_id}")
async def get_product_image(image_id: str, db: AsyncSession = Depends(get_db)):
    record = await db.get(ProductImage, image_id)
    if not record:
        raise HTTPException(404, "Không tìm thấy ảnh")
    return Response(content=record.data, media_type=record.media_type,
                    headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"})


# ---------------- Public Storefront (FR-EC-02, FR-EC-04) ----------------
@router.get("/ecom/categories", response_model=list[EcomCategoryOut])
async def list_public_categories(db: AsyncSession = Depends(get_db)):
    return await service.list_public_categories(db)


@router.get("/ecom/products", response_model=list[EcomProductOut])
async def list_public_products(
    category_id: int | None = None,
    category_code: str | None = None,
    uses: str | None = None,
    certification: str | None = None,
    weight_grams: int | None = Query(default=None, ge=0),
    min_price: Decimal | None = Query(default=None, ge=0),
    max_price: Decimal | None = Query(default=None, ge=0),
    in_stock_only: bool = False,
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    filters = EcomProductFilter(
        category_id=category_id,
        category_code=category_code,
        uses=uses,
        certification=certification,
        weight_grams=weight_grams,
        min_price=min_price,
        max_price=max_price,
        in_stock_only=in_stock_only,
        search=search,
    )
    return await service.list_public_products(db, filters)


@router.get("/ecom/products/{slug}", response_model=EcomProductOut)
async def get_public_product(slug: str, db: AsyncSession = Depends(get_db)):
    return await service.get_public_product_by_slug(db, slug)


# ---------------- Admin TMĐT (Unified Admin Portal) ----------------
@router.get("/admin/ecom-products", response_model=list[EcomProductOut])
async def list_admin_products(
    category_id: int | None = None,
    search: str | None = None,
    _: User = Depends(require_permission(M, "view")),
    db: AsyncSession = Depends(get_db),
):
    return await service.list_admin_products(db, category_id, search)


@router.post("/admin/ecom-products", response_model=EcomProductOut, status_code=201)
async def create_ecom_product(
    body: EcomProductIn,
    request: Request,
    actor: User = Depends(require_permission(M, "create")),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_ecom_product(db, actor, body, client_ip(request))


@router.put("/admin/ecom-products/{ecom_product_id}", response_model=EcomProductOut)
@router.patch("/admin/ecom-products/{ecom_product_id}", response_model=EcomProductOut)
async def update_ecom_product(
    ecom_product_id: int,
    body: EcomProductUpdate,
    request: Request,
    actor: User = Depends(require_permission(M, "update")),
    db: AsyncSession = Depends(get_db),
):
    return await service.update_ecom_product(db, actor, ecom_product_id, body, client_ip(request))


@router.delete("/admin/ecom-products/{ecom_product_id}", status_code=204)
async def delete_ecom_product(
    ecom_product_id: int,
    request: Request,
    actor: User = Depends(require_permission(M, "delete")),
    db: AsyncSession = Depends(get_db),
):
    await service.delete_ecom_product(db, actor, ecom_product_id, client_ip(request))


@router.post("/admin/ecom-products/{ecom_product_id}/variants", response_model=VariantOut, status_code=201)
async def create_variant(
    ecom_product_id: int,
    body: VariantIn,
    request: Request,
    actor: User = Depends(require_permission(M, "create")),
    db: AsyncSession = Depends(get_db),
):
    return await service.create_variant(db, actor, ecom_product_id, body, client_ip(request))


@router.put("/admin/ecom-variants/{variant_id}", response_model=VariantOut)
@router.patch("/admin/ecom-variants/{variant_id}", response_model=VariantOut)
async def update_variant(
    variant_id: int,
    body: VariantUpdate,
    request: Request,
    actor: User = Depends(require_permission(M, "update")),
    db: AsyncSession = Depends(get_db),
):
    return await service.update_variant(db, actor, variant_id, body, client_ip(request))


@router.delete("/admin/ecom-variants/{variant_id}", status_code=204)
async def delete_variant(
    variant_id: int,
    request: Request,
    actor: User = Depends(require_permission(M, "delete")),
    db: AsyncSession = Depends(get_db),
):
    await service.delete_variant(db, actor, variant_id, client_ip(request))


@router.post("/admin/ecom-products/{ecom_product_id}/combo-items", response_model=ComboItemOut, status_code=201)
async def add_combo_item(
    ecom_product_id: int,
    body: ComboItemIn,
    request: Request,
    actor: User = Depends(require_permission(M, "create")),
    db: AsyncSession = Depends(get_db),
):
    return await service.add_combo_item(db, actor, ecom_product_id, body, client_ip(request))


@router.delete("/admin/ecom-products/{ecom_product_id}/combo-items/{item_id}", status_code=204)
async def remove_combo_item(
    ecom_product_id: int,
    item_id: int,
    request: Request,
    actor: User = Depends(require_permission(M, "delete")),
    db: AsyncSession = Depends(get_db),
):
    await service.remove_combo_item(db, actor, ecom_product_id, item_id, client_ip(request))
