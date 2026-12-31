"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Alert } from "@/shared/ui/Alert";
import { useStorefrontCatalog } from "../hooks/useStorefrontCatalog";
import { resolveProductImage } from "../productImage";
import type { StoreCatalogFilter } from "../types";
import { HomeHero } from "./HomeHero";
import { StoreFooter } from "./StoreFooter";
import { StoreHeader } from "./StoreHeader";

const FEATURED_FILTER: StoreCatalogFilter = {
  categoryCode: "",
  uses: "",
  certification: "",
  weightGrams: null,
  minPrice: null,
  maxPrice: null,
  inStockOnly: false,
  search: "",
};

export function StorefrontHomeView() {
  const { products, loading, error } = useStorefrontCatalog(FEATURED_FILTER);
  const featured = products.filter((product) => product.isFeatured);

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <StoreHeader transparentOverHero />
      <main>
        <HomeHero />

        <section id="home-categories" aria-labelledby="featured-title" className="mx-auto max-w-7xl scroll-mt-32 px-4 py-12 sm:px-6 sm:py-16">
          <div className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-2">
            <h2 id="featured-title" className="font-serif text-3xl font-semibold normal-case text-forest-dark sm:text-4xl">
              Sản phẩm nổi bật
            </h2>
            <Link href="/shop#catalog-section" className="inline-flex min-h-11 items-center gap-2 font-semibold text-mushroom underline underline-offset-4">
              Xem toàn bộ sản phẩm <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          {error ? (
            <Alert message={error} />
          ) : loading ? (
            <p className="mt-5 text-sm text-stone-600" role="status">Đang tải sản phẩm…</p>
          ) : featured.length === 0 ? (
            <p className="mt-5 text-sm text-stone-600">Danh mục đang được cập nhật.</p>
          ) : (
            <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-4 lg:gap-x-6">
              {featured.map((product) => (
                <li key={product.id} className="flex min-w-0 flex-col">
                  <Link href={`/shop/products/${product.slug}`} className="group block flex-1 rounded-lg">
                    <img
                      src={resolveProductImage(product)}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full rounded-lg bg-cream-deep object-cover"
                    />
                    <h3 className="mt-3 font-serif text-base font-semibold leading-snug text-forest-dark group-hover:text-mushroom sm:text-xl">
                      {product.name}
                    </h3>
                    {product.shortDesc && (
                      <p className="mt-2 text-sm leading-relaxed text-stone-700">
                        {product.shortDesc}
                      </p>
                    )}
                  </Link>
                  <Link
                    href={`/shop/products/${product.slug}`}
                    aria-label={`Xem chi tiết ${product.name}`}
                    className="mt-4 inline-flex min-h-11 w-fit items-center gap-2 rounded-full border border-mushroom px-4 py-2 text-sm font-semibold text-mushroom transition-colors hover:bg-mushroom hover:text-white"
                  >
                    Xem chi tiết <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="brand-reason-title" className="bg-cream-deep text-forest-dark">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-2 md:items-center md:gap-12">
            <div className="max-w-xl space-y-5">
              <h2 id="brand-reason-title" className="font-serif text-3xl font-semibold normal-case text-forest-dark sm:text-4xl">
                Vì sao chọn Mộc Chi Thảo?
              </h2>
              <p className="text-base leading-relaxed text-stone-700">Chọn nấm nguyên tai hoặc trà túi lọc theo cách bạn muốn dùng. Nếu bạn ưu tiên nấm còn nguyên bào tử, hãy xem mô tả trên bao bì của từng quy cách trước khi chọn.</p>
              <Link href="/blog" className="inline-flex min-h-11 items-center gap-2 font-semibold text-mushroom underline underline-offset-4 hover:text-mushroom-dark">
                Đọc hướng dẫn sử dụng <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <img src="/images/sp2-tra-tui-loc.webp" alt="Hộp trà túi lọc Mộc Chi Thảo và tách trà" loading="lazy" className="aspect-[16/9] w-full rounded-xl object-cover object-center" />
          </div>
        </section>

      </main>

      <StoreFooter noMarginTop />
    </div>
  );
}
