from io import BytesIO

import pytest
from PIL import Image

from app.modules.products.models import ProductCategory
from tests.conftest import ADMIN, auth_headers


@pytest.mark.asyncio
async def test_featured_product_and_image_upload(client, session_factory):
    async with session_factory() as db:
        category = ProductCategory(code="MEDIA-TEST", name="Nấm")
        db.add(category)
        await db.commit()
        category_id = category.id

    content = BytesIO()
    Image.new("RGB", (16, 16), "red").save(content, format="PNG")
    image = content.getvalue()
    assert (await client.post("/api/v1/admin/product-images", content=image)).status_code == 401
    sales = await auth_headers(client, "banhang@mocchithao.example.com")
    assert (await client.post("/api/v1/admin/product-images", headers=sales, content=image)).status_code == 403
    admin = await auth_headers(client, ADMIN[0], ADMIN[1])
    assert (await client.post("/api/v1/admin/product-images", headers=admin, content=b"not an image")).status_code == 422
    assert (await client.post("/api/v1/admin/product-images", headers=admin, content=b"x" * (5 * 1024 * 1024 + 1))).status_code == 413
    uploaded = await client.post("/api/v1/admin/product-images", headers=admin, content=image)
    assert uploaded.status_code == 201
    url = uploaded.json()["url"]
    served = await client.get(url)
    assert served.status_code == 200 and served.headers["content-type"] == "image/png" and served.content == image

    created = await client.post("/api/v1/admin/ecom-products", headers=admin,
        json={"category_id": category_id, "name": "Nấm mới", "slug": "nam-moi", "images": [url],
              "is_published": True, "is_featured": True})
    assert created.status_code == 201 and created.json()["is_featured"] is True
    product_id = created.json()["id"]
    public = (await client.get("/api/v1/ecom/products")).json()
    assert public[0]["is_featured"] is True and public[0]["images"] == [url]
    updated = await client.patch(f"/api/v1/admin/ecom-products/{product_id}", headers=admin, json={"is_featured": False})
    assert updated.status_code == 200 and updated.json()["is_featured"] is False
    assert (await client.get("/api/v1/ecom/products")).json()[0]["is_featured"] is False
    assert (await client.patch(f"/api/v1/admin/ecom-products/{product_id}", headers=admin, json={"is_published": False})).status_code == 200
    assert (await client.get("/api/v1/ecom/products")).json() == []
