"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listPublicProducts } from "../service";
import type { StoreProduct } from "../types";

export function Recommendations({ slugs }: { slugs: string[] }) {
  const [catalog, setCatalog] = useState<StoreProduct[]>([]);
  useEffect(() => {
    let active = true;
    listPublicProducts().then(rows => { if (active) setCatalog(rows); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const selected = catalog.filter(p => slugs.includes(p.slug));
  if (!selected.length) return null;
  const skus = new Set(selected.flatMap(p => p.variants.map(v => v.sku)));
  const categories = new Set(selected.map(p => p.categoryCode));
  function score(p: StoreProduct) {
    if (p.comboItems.some(i => skus.has(i.componentSku))) return 4;
    if (p.categoryCode === "MCT-QUA-BIEU" && !categories.has(p.categoryCode)) return 3;
    if (p.categoryCode === "MCT-TRA-THAO-MOC" && categories.has("MCT-NAM-KHO")) return 2;
    return categories.has(p.categoryCode) ? 1 : 0;
  }
  const related = catalog.filter(p => !slugs.includes(p.slug) && p.variants.length)
    .sort((a,b) => score(b)-score(a) || a.id-b.id).slice(0,3);
  if (!related.length) return null;
  return <section className="rounded-xl border bg-white p-4"><h2 className="text-base">Gợi ý dùng kèm</h2>
    <ul className="mt-2 space-y-2">{related.map(p => <li key={p.id}><Link className="text-mushroom underline" href={"/shop/products/" + p.slug}>{p.name}</Link></li>)}</ul></section>;
}
