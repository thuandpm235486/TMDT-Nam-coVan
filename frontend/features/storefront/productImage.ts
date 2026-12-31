import type { StoreProduct } from "./types";

export function resolveProductImage(product: StoreProduct, index = 0): string {
  return product.images[index] || product.images[0] || "/images/moc-chi-thao-brand.png";
}
