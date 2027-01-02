"use client";

import { useEffect, useState } from "react";
import { errorMessage } from "@/shared/http";
import { notify } from "@/shared/toast";
import * as service from "../service";
import type { EcomCategoryOption, SkuOption } from "../types";

export interface UseCatalogOptions {
  categories: EcomCategoryOption[];
  skus: SkuOption[];
  loading: boolean;
}

export function useCatalogOptions(editable: boolean): UseCatalogOptions {
  const [categories, setCategories] = useState<EcomCategoryOption[]>([]);
  const [skus, setSkus] = useState<SkuOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([service.listCategoryOptions(editable), editable ? service.listSkuOptions() : Promise.resolve([])])
      .then(([cats, skuList]) => {
        if (!active) return;
        setCategories(cats);
        setSkus(skuList);
      })
      .catch((err) => {
        if (active) notify.error("Tải danh mục / SKU thất bại", errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [editable]);

  return { categories, skus, loading };
}
