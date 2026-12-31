"use client";

import { Check, ShieldCheck, ShoppingBag, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { beginDirectCheckout, useStoreCart } from "../hooks/useStoreCart";
import { resolveProductImage } from "../productImage";
import type { StoreProduct } from "../types";

const formatVnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;

export interface ProductCardProps {
  product: StoreProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useStoreCart();
  const router = useRouter();
  const [justAdded, setJustAdded] = useState(false);

  const firstVariant = product.variants[0];
  const minPrice = product.variants.length
    ? Math.min(...product.variants.map((v) => v.retailPrice))
    : null;
  const imgSrc = resolveProductImage(product);

  function handleQuickAdd() {
    if (!firstVariant) return;
    addItem(product, firstVariant, 1);
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-2xl border border-copper/25 bg-white transition-all duration-200 hover:-translate-y-1 hover:border-mushroom/40 hover:shadow-lg"
    >
      <div className="relative aspect-square overflow-hidden bg-cream-deep">
        <Link href={`/shop/products/${product.slug}`} aria-label={`Xem chi tiết ${product.name}`} className="block h-full w-full">
        <img
          src={imgSrc}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
        </Link>
        {product.certifications[0] && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-cream/95 px-2.5 py-1 text-[11px] font-medium text-stone-800 backdrop-blur-sm">
            <ShieldCheck className="h-3 w-3 text-mushroom" /> {product.certifications[0]}
          </span>
        )}
        {product.isCombo && (
          <span className="absolute right-3 top-3 rounded-full bg-forest-dark px-2.5 py-1 text-[11px] font-medium text-copper-light">
            Combo
          </span>
        )}

        {/* Thanh nổi Mua ngay / Thêm vào giỏ — chỉ hiện khi rê chuột vào sản phẩm */}
        <div className="absolute inset-x-3 bottom-3 flex items-center gap-2 transition-all duration-300 ease-out sm:translate-y-3 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100">
          {firstVariant && <button type="button" onClick={() => { beginDirectCheckout(product, firstVariant); router.push("/thanh-toan"); }} aria-label={`Mua ngay ${product.name}, ${firstVariant.packLabel}`} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-mushroom px-3 py-2 text-xs font-semibold text-white shadow-md hover:bg-forest-dark">
            <Zap className="h-3.5 w-3.5" /> Mua ngay
          </button>}
          {firstVariant && (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full bg-white/95 px-3 py-2 text-xs font-semibold text-stone-900 shadow-lg backdrop-blur-sm transition-colors hover:bg-amber-50 hover:text-mushroom"
            >
              {justAdded ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" /> Đã thêm
                </>
              ) : (
                <>
                  <ShoppingBag className="h-3.5 w-3.5 text-mushroom" /> Thêm vào giỏ
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-1.5">
          <h3 className="line-clamp-2 font-serif text-lg font-semibold leading-snug text-forest-dark [text-wrap:balance] group-hover:text-mushroom">
            <Link href={`/shop/products/${product.slug}`}>{product.name}</Link>
          </h3>
          {product.shortDesc && (
            <p className="line-clamp-2 text-sm leading-relaxed text-stone-600 [text-wrap:pretty]">{product.shortDesc}</p>
          )}
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-2 border-t border-stone-100 pt-3.5">
          <div>
            {minPrice !== null ? (
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-lg font-bold text-mushroom">{formatVnd(minPrice)}</span>
                {firstVariant?.compareAtPrice && (
                  <span className="text-xs text-stone-600 line-through">
                    {formatVnd(firstVariant.compareAtPrice)}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-xs text-stone-600">Liên hệ báo giá</span>
            )}
          </div>
          <span className="text-xs font-medium text-stone-500 tabular-nums">
            {product.variants.length} quy cách
          </span>
        </div>
      </div>
    </article>
  );
}
