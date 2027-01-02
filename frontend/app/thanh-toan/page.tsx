"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { recordVisit } from "@/features/storefront/visit";
import { apiRequest, errorMessage } from "@/shared/http";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";
import { removePurchasedItems } from "@/features/storefront/hooks/useStoreCart";
import type { StoreCartItem } from "@/features/storefront/types";
import { getProfile, type Profile } from "@/features/auth/profile";

type Receipt = {
  order_code: string; total_amount: string; customer_name: string; customer_phone: string; cancel_token: string;
  shipping_address: string; created_at: string; shipping_label: string; shipping_fee_estimate: string;
  shipping_weight_grams: number; shipping_weight_estimated: boolean; shipping_eta_min_days: number; shipping_eta_max_days: number;
  items: { name: string; sku: string; quantity: string; unit_price: string; line_total: string }[];
};
const money = (value: string) => `${Number(value).toLocaleString("vi-VN")} ₫`;
type ShippingQuote = { code: string; label: string; fee: number; total_weight_grams: number; weight_estimated: boolean; eta_min_days: number; eta_max_days: number };

export default function CheckoutPage() {
  const [checkout, setCheckout] = useState<{ mode: "cart" | "direct"; items: StoreCartItem[] } | null>(null);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [shippingQuote, setShippingQuote] = useState<ShippingQuote | null>(null);
  const [shippingError, setShippingError] = useState("");
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("mct_checkout");
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && (parsed.mode === "cart" || parsed.mode === "direct") && Array.isArray(parsed.items)) setCheckout(parsed);
    } catch { /* An unavailable or invalid selection is treated as empty. */ }
    void getProfile().then(setProfile).catch(() => undefined).finally(() => setReady(true));
  }, []);
  useEffect(() => {
    let active = true;
    if (!checkout?.items.length) return;
    setShippingQuote(null); setShippingError("");
    apiRequest<ShippingQuote>("POST", "/orders/shipping-quote", {
      items: checkout.items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
    }).then((quote) => { if (active) setShippingQuote(quote); })
      .catch((err) => { if (active) setShippingError(errorMessage(err)); });
    return () => { active = false; };
  }, [checkout]);
  const items = checkout?.items ?? [];
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<Receipt | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  async function cancelOrder() {
    if (!order || cancelling || !window.confirm(`Bạn muốn hủy đơn ${order.order_code}?`)) return;
    setCancelling(true);
    setError("");
    try {
      await apiRequest<void>("POST", `/orders/receipt/${encodeURIComponent(order.order_code)}/cancel`, { token: order.cancel_token });
      setCancelled(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || items.length === 0 || !shippingQuote) return;
    setSending(true);
    setError("");
    const data = new FormData(event.currentTarget);
    const payment = "cod";
    try {
      const result = await apiRequest<Receipt>("POST", "/orders/checkout", {
        visit_id: await recordVisit(),
        customer_name: String(data.get("name") ?? "").trim(),
        customer_phone: String(data.get("phone") ?? "").trim(),
        shipping_address: String(data.get("address") ?? "").trim(),
        payment,
        shipping_method: shippingQuote.code,
        quoted_shipping_fee: shippingQuote.fee,
        quoted_product_total: subtotal,
        items: items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
      });
      setOrder(result);
      window.gtag?.("event", "purchase", {
        transaction_id: result.order_code, currency: "VND", value: Number(result.total_amount),
        items: result.items.map(i => ({ item_id: i.sku, item_name: i.name, price: Number(i.unit_price), quantity: Number(i.quantity) })),
      });
      if (checkout?.mode === "cart") removePurchasedItems(items);
      sessionStorage.removeItem("mct_checkout");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  if (order) return <StoreInfoPage title={cancelled ? "Đơn hàng đã hủy" : "Đặt hàng thành công"}>
    <p role="status">{cancelled ? "Đơn hàng của bạn đã được hủy." : "Cảm ơn bạn đã đặt hàng tại Mộc Chi Thảo."}</p>
    <section aria-labelledby="receipt-title" className="rounded-xl border border-copper/25 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap justify-between gap-3 border-b border-stone-200 pb-4">
        <div><h2 id="receipt-title" className="font-serif text-2xl font-semibold normal-case">Thông tin đơn hàng</h2><p className="mt-1 text-sm text-stone-600">Mã đơn: <strong>{order.order_code}</strong></p></div>
        <p className="text-sm text-stone-600">{new Date(order.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
      </div>
      <dl className="space-y-1 border-b border-stone-200 py-4 text-sm"><div><dt className="inline font-semibold">Người nhận: </dt><dd className="inline">{order.customer_name}</dd></div><div><dt className="inline font-semibold">Điện thoại: </dt><dd className="inline">{order.customer_phone}</dd></div><div><dt className="inline font-semibold">Địa chỉ: </dt><dd className="inline">{order.shipping_address}</dd></div><div><dt className="inline font-semibold">Thanh toán: </dt><dd className="inline">Khi nhận hàng (COD)</dd></div></dl>
      <ul className="divide-y divide-stone-200">{order.items.map((item) => {
        const image = items.find((selected) => selected.sku === item.sku)?.image;
        return <li key={item.sku} className="flex items-start gap-3 py-3 text-sm">
          {image && <img src={image} alt={item.name} className="size-16 shrink-0 rounded-lg bg-cream-deep object-cover sm:size-20" />}
          <div className="min-w-0 flex-1"><p className="font-semibold">{item.name}</p><p className="mt-1 text-stone-600">{money(item.unit_price)} × {Number(item.quantity)}</p></div>
          <span className="shrink-0 font-semibold tabular-nums">{money(item.line_total)}</span>
        </li>;
      })}</ul>
      <div className="mb-4 rounded-lg bg-cream px-4 py-3 text-sm font-semibold text-forest-dark">{order.shipping_label} · Dự kiến {order.shipping_eta_min_days}–{order.shipping_eta_max_days} ngày làm việc sau khi gửi hàng</div>
      <div className="space-y-2 border-t border-stone-200 pt-4">
        <div className="flex justify-between gap-4"><span>Tiền sản phẩm</span><span className="tabular-nums">{money(order.total_amount)}</span></div>
        <div className="flex justify-between gap-4"><span>Phí giao hàng dự kiến</span><span className="tabular-nums">{money(order.shipping_fee_estimate)}</span></div>
        <div className="flex justify-between gap-4 font-bold"><span>Tổng dự kiến</span><span className="tabular-nums text-mushroom">{money(String(Number(order.total_amount) + Number(order.shipping_fee_estimate)))}</span></div>
      </div>
      <p className="mt-2 text-sm text-stone-600">Phí giao hàng sẽ được cửa hàng xác nhận.</p>
      {error && <p role="alert" className="mt-3 text-sm text-mushroom">{error}</p>}
      {!cancelled && <button type="button" onClick={cancelOrder} disabled={cancelling} className="mt-4 min-h-11 rounded-full border border-mushroom px-5 text-sm font-semibold text-mushroom hover:bg-mushroom hover:text-white disabled:opacity-50">{cancelling ? "Đang hủy…" : "Hủy đơn hàng"}</button>}
    </section>
    <Link href="/shop" className="inline-block font-semibold text-mushroom underline underline-offset-4">Tiếp tục xem sản phẩm</Link>
  </StoreInfoPage>;

  return <StoreInfoPage title="Thanh toán">
    {!ready ? <p>Đang tải sản phẩm…</p> : items.length === 0 ? <p>Chưa có sản phẩm được chọn. <Link href="/shop" className="text-mushroom underline">Chọn sản phẩm</Link></p> : <>
      <section aria-labelledby="checkout-products" className="rounded-xl border border-copper/25 bg-white p-4 sm:p-5">
        <h2 id="checkout-products" className="font-serif text-xl font-semibold normal-case text-forest-dark">Sản phẩm đã chọn</h2>
        <ul className="mt-2 divide-y divide-stone-200">
          {items.map((item) => (
            <li key={item.variantId} className="flex items-start gap-3 py-4 sm:gap-4">
              <Link href={`/shop/products/${item.slug}`} className="shrink-0 rounded-lg">
                <img src={item.image} alt={item.name} className="size-20 rounded-lg bg-cream-deep object-cover sm:size-24" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/shop/products/${item.slug}`} className="font-semibold leading-snug text-forest-dark hover:text-mushroom">{item.name}</Link>
                <p className="mt-1 text-sm text-stone-700">{item.packLabel} · Số lượng: {item.quantity}</p>
                <p className="mt-1 text-sm text-stone-600">Đơn giá: {item.unitPrice.toLocaleString("vi-VN")} ₫</p>
                <p className="mt-1 font-semibold tabular-nums text-mushroom">{(item.unitPrice * item.quantity).toLocaleString("vi-VN")} ₫</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="flex justify-between gap-4 border-t border-stone-200 pt-4 font-semibold"><span>Tạm tính</span><span className="tabular-nums text-mushroom">{subtotal.toLocaleString("vi-VN")} ₫</span></div>
        {shippingError ? <p role="alert" className="mt-3 text-sm text-mushroom">{shippingError}</p> : !shippingQuote && <p role="status" className="mt-3 text-sm">Đang tính phí giao hàng…</p>}
        {shippingQuote && <><div className="mt-4 rounded-lg border border-copper/25 bg-cream px-4 py-3 text-sm font-semibold text-forest-dark">{shippingQuote.label} · Dự kiến {shippingQuote.eta_min_days}–{shippingQuote.eta_max_days} ngày làm việc sau khi gửi hàng</div>
        <div className="mt-3 flex justify-between gap-4 text-sm"><span>Phí giao hàng dự kiến</span><span className="tabular-nums">{shippingQuote.fee.toLocaleString("vi-VN")} ₫</span></div>
        <div className="mt-2 flex justify-between gap-4 font-semibold"><span>Tổng dự kiến</span><span className="tabular-nums">{(subtotal + shippingQuote.fee).toLocaleString("vi-VN")} ₫</span></div></>}
      </section>
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-copper/25 bg-white p-5">
        <label className="block text-sm font-semibold">Họ tên<input required minLength={2} maxLength={255} name="name" defaultValue={profile?.full_name ?? ""} autoComplete="name" className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3" /></label>
        <label className="block text-sm font-semibold">Số điện thoại<input required minLength={8} maxLength={30} name="phone" defaultValue={profile?.phone ?? ""} autoComplete="tel" className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3" /></label>
        <label className="block text-sm font-semibold">Địa chỉ giao hàng<input required minLength={5} maxLength={500} name="address" defaultValue={profile?.address ?? ""} autoComplete="street-address" className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3" /></label>
        <fieldset><legend className="text-sm font-semibold">Phương thức thanh toán</legend><label className="mt-2 flex min-h-11 items-center gap-2"><input type="radio" name="payment" value="cod" defaultChecked className="size-4 accent-mushroom" /> Thanh toán khi nhận hàng (COD)</label></fieldset>
        {error && <p role="alert" className="text-sm text-mushroom">{error}</p>}
        <button disabled={sending || !shippingQuote} className="min-h-11 rounded-full bg-mushroom px-6 font-semibold text-white disabled:opacity-50">{sending ? "Đang tạo đơn…" : "Đặt hàng"}</button>
      </form>
    </>}
  </StoreInfoPage>;
}
