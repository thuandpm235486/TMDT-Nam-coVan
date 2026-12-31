"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/shared/ui/Alert";
import { Button } from "@/shared/ui/Button";
import { Modal } from "@/shared/ui/Modal";
import { SelectField } from "@/shared/ui/SelectField";
import { TextField } from "@/shared/ui/TextField";
import { errorMessage, resolveMediaUrl, uploadProductImage } from "@/shared/http";
import type { ActionResult, EcomCategoryOption, EcomProduct, EcomProductInput } from "../types";

function toSlug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface EcomProductFormProps {
  initial?: EcomProduct;
  categories: EcomCategoryOption[];
  onSubmit: (input: EcomProductInput) => Promise<ActionResult>;
  onClose: () => void;
}

export function EcomProductForm({ initial, categories, onSubmit, onClose }: EcomProductFormProps) {
  const [categoryId, setCategoryId] = useState<number>(initial?.categoryId ?? categories[0]?.id ?? 0);
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [shortDesc, setShortDesc] = useState(initial?.shortDesc ?? "");
  const [uses, setUses] = useState(initial?.uses ?? "");
  const [usageGuide, setUsageGuide] = useState(initial?.usageGuide ?? "");
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [seoDesc, setSeoDesc] = useState(initial?.seoDesc ?? "");
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? 0));
  const [isCombo, setIsCombo] = useState(initial?.isCombo ?? false);
  const [isPublished, setIsPublished] = useState(initial?.isPublished ?? true);
  const [isFeatured, setIsFeatured] = useState(initial?.isFeatured ?? false);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!imageFile) { setPreview(""); return; }
    const url = URL.createObjectURL(imageFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
    let nextImages = images;
    if (imageFile) {
      const url = uploadedUrl ?? await uploadProductImage(imageFile);
      setUploadedUrl(url);
      nextImages = [url, ...images.slice(1)];
    }
    const res = await onSubmit({
      categoryId,
      name: name.trim(),
      slug: slug.trim(),
      shortDesc: shortDesc.trim(),
      description: initial?.description ?? "",
      uses: uses.trim(),
      usageGuide: usageGuide.trim(),
      certifications: initial?.certifications ?? [],
      images: nextImages,
      isCombo,
      defaultBatchCode: initial?.defaultBatchCode ?? "",
      seoTitle: seoTitle.trim(),
      seoDesc: seoDesc.trim(),
      sortOrder: Number(sortOrder) || 0,
      isPublished,
      isFeatured,
    });
    if (res.ok) onClose();
    else setError(res.error);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title={initial ? "Sửa sản phẩm TMĐT" : "Thêm sản phẩm TMĐT"}
      description="Chọn danh mục dùng chung và cấu hình thông tin hiển thị bán hàng"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="max-h-[75vh] space-y-3 overflow-y-auto pr-1">
        <SelectField
          label="Danh mục"
          value={String(categoryId)}
          onChange={(e) => setCategoryId(Number(e.target.value))}
          options={categories.map((c) => ({ value: String(c.id), label: `${c.name} (${c.code})` }))}
        />
        <TextField
          label="Tên sản phẩm TMĐT"
          required
          value={name}
          onChange={(e) => {
            const val = e.target.value;
            setName(val);
            if (!slugTouched) setSlug(toSlug(val));
          }}
        />
        <TextField
          label="Slug (URL)"
          required
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
        />
        <TextField label="Mô tả ngắn" value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} />
        <div className="space-y-2 text-sm">
          <label htmlFor="product-image" className="block font-medium text-slate-700">Ảnh sản phẩm</label>
          {(preview || images[0]) && <img src={preview || resolveMediaUrl(images[0])} alt="Ảnh sản phẩm xem trước" className="size-28 rounded-lg border border-slate-200 object-cover" />}
          <div className="flex flex-wrap items-center gap-3"><label htmlFor="product-image" className="cursor-pointer rounded-lg bg-cream-deep px-3 py-2 text-sm font-semibold text-forest-dark hover:bg-copper/25">Chọn ảnh</label><span className="min-w-0 break-all text-xs text-slate-600">{imageFile?.name ?? "Chưa chọn ảnh mới"}</span></div>
          <input id="product-image" type="file" accept="image/jpeg,image/png,image/webp" disabled={submitting} className="sr-only" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
              setError("Chọn ảnh JPG, PNG hoặc WebP không quá 5 MB.");
              setImageFile(null); setUploadedUrl(null);
              event.currentTarget.value = "";
              return;
            }
            setError(null); setImageFile(file); setUploadedUrl(null);
          }} />
          <p className="text-xs text-slate-600">JPG, PNG hoặc WebP, tối đa 5 MB. Ảnh được lưu khi bạn lưu sản phẩm.</p>
          {(images.length > 0 || imageFile) && <button type="button" disabled={submitting} onClick={() => { setImages([]); setImageFile(null); setUploadedUrl(null); const input = document.getElementById("product-image") as HTMLInputElement | null; if (input) input.value = ""; }} className="text-xs font-semibold text-mushroom underline">Bỏ ảnh sản phẩm</button>}
        </div>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-copper/25 bg-cream/50 px-3 py-3 text-sm">
          <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="mt-0.5" />
          <span><span className="block font-semibold text-forest-dark">Hiển thị ở trang chủ</span><span className="mt-0.5 block text-xs text-slate-600">Sản phẩm sẽ xuất hiện ở mục Sản phẩm nổi bật khi đang mở bán.</span></span>
        </label>
        <TextField label="Công dụng chính (để lọc)" value={uses} onChange={(e) => setUses(e.target.value)} />
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-slate-700">Hướng dẫn sử dụng / pha trà</span>
          <textarea
            rows={2}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            value={usageGuide}
            onChange={(e) => setUsageGuide(e.target.value)}
          />
        </label>
          <TextField
            label="Thứ tự hiển thị"
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        <TextField label="SEO Title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
        <TextField label="SEO Description" value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 pt-1 text-sm">
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={isCombo} onChange={(e) => setIsCombo(e.target.checked)} />
            <span>Là gói Combo</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            <span>Đang mở bán</span>
          </label>
        </div>
        {isFeatured && !isPublished && <p className="text-xs text-slate-600">Sản phẩm chỉ hiện trên trang chủ khi được mở bán.</p>}
        {error && <Alert message={error} />}
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" disabled={submitting || categoryId === 0}>
            {submitting ? "Đang lưu..." : "Lưu sản phẩm"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
