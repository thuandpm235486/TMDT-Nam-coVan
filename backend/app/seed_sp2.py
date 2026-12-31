from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.ecom_catalog.models import ComboItem, EcomProduct, ProductVariant
from app.modules.products.models import Product, ProductCategory


SP2_CATEGORIES = {
    "MCT-NAM-KHO": "Nấm khô",
    "MCT-TRA-THAO-MOC": "Trà thảo mộc",
    "MCT-QUA-BIEU": "Quà biếu",
}

COMBO_SLUG = "combo-linh-chi-thai-lat-va-tra-tui-loc"
COMBO_COMPONENTS = ("MCT-TL-ZIP-100", "MCT-TRA-20")

SP2_DEMO_DETAILS = {
    "nam-linh-chi-do-nguyen-tai": "Sản phẩm minh họa: nấm linh chi đỏ khô dạng nguyên tai. Quy cách 100 g, 250 g và 500 g. Bảo quản kín ở nơi khô ráo, tránh ánh nắng và kiểm tra bao bì trước khi sử dụng.",
    "nam-linh-chi-do-thai-lat": "Sản phẩm minh họa: nấm linh chi đỏ khô thái lát, đóng túi zip 100 g, túi zip 200 g hoặc hũ 150 g. Đóng kín sau khi mở, tránh ẩm và ánh nắng.",
    "tra-tui-loc-nam-linh-chi-do": "Sản phẩm minh họa: trà túi lọc linh chi đỏ dạng hộp 20 túi hoặc 40 túi. Để hộp trà ở nơi khô ráo, đậy kín sau khi mở.",
    "hop-qua-suc-khoe": "Sản phẩm minh họa: hộp quà gồm trà và nấm khô. Bản Tiêu chuẩn và Cao cấp là hai lựa chọn demo; thành phần thực tế do nhóm xác nhận trước khi bán.",
    COMBO_SLUG: "Sản phẩm minh họa: một túi nấm thái lát 100 g và một hộp trà 20 túi. Bảo quản khô ráo, đóng kín sau khi mở.",
}

# Demo catalog for the local shop. Weights of tea and gifts are not yet specified.
SP2_PRODUCTS = [
    (
        "nam-linh-chi-do-nguyen-tai", "MCT-NAM-KHO", "Nấm Linh Chi Đỏ Nguyên Tai",
        "Nấm linh chi đỏ khô dạng nguyên tai, có ba lựa chọn trọng lượng.",
        "Đóng kín bao bì sau khi mở. Bảo quản nơi khô ráo, tránh ánh nắng trực tiếp.",
        "linh-chi-nguyen-tai", "hộp",
        [("NT-100", "100 g", 100, 250_000), ("NT-250", "250 g", 250, 550_000),
         ("NT-500", "500 g", 500, 1_050_000)],
    ),
    (
        "nam-linh-chi-do-thai-lat", "MCT-NAM-KHO", "Nấm Linh Chi Đỏ Thái Lát",
        "Nấm linh chi đỏ khô đã thái lát, có lựa chọn túi zip hoặc hũ.",
        "Đóng kín túi hoặc hũ sau khi mở. Bảo quản nơi khô ráo và tránh ẩm.",
        "linh-chi-thai-lat", "gói",
        [("TL-ZIP-100", "Túi zip 100 g", 100, 230_000),
         ("TL-ZIP-200", "Túi zip 200 g", 200, 420_000),
         ("TL-HU-150", "Hũ 150 g", 150, 360_000)],
    ),
    (
        "tra-tui-loc-nam-linh-chi-do", "MCT-TRA-THAO-MOC", "Trà Túi Lọc Nấm Linh Chi Đỏ",
        "Trà linh chi đỏ đóng túi lọc, có hộp 20 túi và 40 túi.",
        "Pha theo hướng dẫn trên bao bì. Giữ túi lọc ở nơi khô ráo.",
        "tra-tui-loc", "hộp",
        [("TRA-20", "Hộp 20 túi", 0, 120_000), ("TRA-40", "Hộp 40 túi", 0, 220_000)],
    ),
    (
        "hop-qua-suc-khoe", "MCT-QUA-BIEU", "Hộp Quà Sức Khỏe",
        "Hộp quà Mộc Chi Thảo với hai lựa chọn Tiêu chuẩn và Cao cấp.",
        "Bảo quản ở nơi khô ráo; xem hướng dẫn riêng trên bao bì từng món.",
        "hop-qua", "hộp",
        [("QUA-TC", "Hộp quà Tiêu chuẩn", 0, 450_000),
         ("QUA-CC", "Hộp quà Cao cấp", 0, 750_000)],
    ),
    (
        COMBO_SLUG, "MCT-QUA-BIEU", "Combo Linh Chi Thái Lát & Trà Túi Lọc",
        "Gồm một túi linh chi đỏ thái lát 100 g và một hộp trà linh chi đỏ 20 túi.",
        "Bảo quản nơi khô ráo. Đóng kín túi nấm sau khi mở.",
        "combo-linh-chi-va-tra", "bộ",
        [("COMBO-100-20", "Túi 100 g + hộp 20 túi", 0, 329_000)],
    ),
]


async def seed_sp2_catalog(db: AsyncSession) -> None:
    category_ids = {}
    for code, name in SP2_CATEGORIES.items():
        category = await db.scalar(select(ProductCategory).where(ProductCategory.code == code))
        if category is None:
            category = ProductCategory(code=code, name=name)
            db.add(category)
            await db.flush()
        category_ids[code] = category.id

    for order, (slug, category_code, name, description, storage, image, unit, variants) in enumerate(SP2_PRODUCTS, start=-4):
        existing_id = await db.scalar(select(EcomProduct.id).where(EcomProduct.slug == slug))
        if existing_id is not None:
            continue

        category_id = category_ids[category_code]
        listing = EcomProduct(
            category_id=category_id,
            slug=slug,
            name=name,
            short_desc=f"{description} Giá và ảnh bao bì minh họa cho bản demo.",
            description=SP2_DEMO_DETAILS[slug],
            usage_guide=storage,
            images=[f"/images/sp2-{image}.webp"],
            is_combo=slug == COMBO_SLUG,
            is_featured=slug != COMBO_SLUG,
            sort_order=order,
        )
        db.add(listing)
        await db.flush()

        for code, label, weight_grams, price in variants:
            sku = f"MCT-{code}"
            item = await db.scalar(select(Product).where(Product.sku == sku))
            if item is None:
                variant_unit = "hũ" if code == "TL-HU-150" else unit
                item = Product(sku=sku, name=f"{name} — {label}", category_id=category_id,
                               unit=variant_unit, spec=label, product_type="finished_good")
                db.add(item)
                await db.flush()

            db.add(ProductVariant(ecom_product_id=listing.id, product_id=item.id, pack_label=label,
                                  weight_grams=weight_grams, retail_price=Decimal(price)))

        if slug == COMBO_SLUG:
            component_ids = (
                await db.scalars(
                    select(ProductVariant.id).join(Product, ProductVariant.product_id == Product.id)
                    .where(Product.sku.in_(COMBO_COMPONENTS))
                )
            ).all()
            if len(component_ids) != len(COMBO_COMPONENTS):
                raise ValueError("The SP2 combo needs exactly one variant for each component SKU.")
            db.add_all([
                ComboItem(combo_product_id=listing.id, component_variant_id=variant_id, quantity=1)
                for variant_id in component_ids
            ])
