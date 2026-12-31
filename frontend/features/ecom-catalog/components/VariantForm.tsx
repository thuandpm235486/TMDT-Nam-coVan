"use client";

import { useState, type FormEvent } from "react";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import type { ActionResult, ProductVariant, SkuOption, VariantInput } from "../types";

export interface VariantFormProps {
  initial?: ProductVariant;
  skus: SkuOption[];
  onSubmit: (input: VariantInput) => Promise<ActionResult>;
  onClose: () => void;
}

export function VariantForm({ initial, skus, onSubmit, onClose }: VariantFormProps) {
  const [productId, setProductId] = useState<number>(initial?.productId ?? skus[0]?.id ?? 0);
  const [packLabel, setPackLabel] = useState(initial?.packLabel ?? "");
  const [weightGrams, setWeightGrams] = useState(String(initial?.weightGrams ?? 100));
  const [retailPrice, setRetailPrice] = useState(String(initial?.retailPrice ?? ""));
  const [compareAtPrice, setCompareAtPrice] = useState(
    initial?.compareAtPrice !== null && initial?.compareAtPrice !== undefined ? String(initial.compareAtPrice) : "",
  );
  const [isActive, setIsActive] = useState(initial?.isActive ?? true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await onSubmit({
      productId,
      packLabel: packLabel.trim(),
      weightGrams: Number(weightGrams) || 0,
      retailPrice: Number(retailPrice),
      compareAtPrice: compareAtPrice.trim() ? Number(compareAtPrice) : null,
      b2bTiers: initial?.b2bTiers ?? [],
      isActive,
    });
    setSubmitting(false);
    if (res.ok) onClose();
    else setError(res.error);
  }

  return (
    <Modal
      title={initial ? "Sửa biến thể đóng gói" : "Thêm biến thể đóng gói"}
      description="Liên kết với hàng hóa trong kho và thiết lập giá bán"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        <SelectField
          label="SKU hàng hóa trong kho"
          value={String(productId)}
          onChange={(e) => setProductId(Number(e.target.value))}
          options={skus.map((s) => ({
            value: String(s.id),
            label: `${s.sku} — ${s.name}${s.spec ? ` (${s.spec})` : ""}`,
          }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Quy cách hiển thị"
            required
            placeholder="Hộp 100g"
            value={packLabel}
            onChange={(e) => setPackLabel(e.target.value)}
          />
          <TextField
            label="Khối lượng (gram)"
            type="number"
            min={0}
            required
            value={weightGrams}
            onChange={(e) => setWeightGrams(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <TextField
            label="Giá bán lẻ (VNĐ)"
            type="number"
            min={1}
            required
            value={retailPrice}
            onChange={(e) => setRetailPrice(e.target.value)}
          />
          <TextField
            label="Giá gốc gạch ngang"
            type="number"
            min={1}
            value={compareAtPrice}
            onChange={(e) => setCompareAtPrice(e.target.value)}
          />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          <span>Đang kích hoạt</span>
        </label>
        {error && <Alert message={error} />}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" disabled={submitting || productId === 0}>
            {submitting ? "Đang lưu..." : "Lưu biến thể"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
