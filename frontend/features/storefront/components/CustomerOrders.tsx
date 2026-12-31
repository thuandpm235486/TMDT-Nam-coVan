"use client";

import { useEffect, useState } from "react";
import { apiRequest, errorMessage, resolveMediaUrl } from "@/shared/http";

type Order = {
  order_code: string; status: string; status_label: string; total_amount: string; created_at: string;
  shipping_label: string | null; shipping_fee_estimate: string | null;
  shipping_eta_min_days: number | null; shipping_eta_max_days: number | null; shipping_carrier_label: string | null;
  items: { name: string; sku: string; quantity: string; line_total: string; image: string | null }[];
};

const steps = [
  { status: "pending", label: "Chờ xác nhận" },
  { status: "confirmed", label: "Đã xác nhận" },
  { status: "shipping", label: "Đang giao" },
  { status: "completed", label: "Hoàn thành" },
];

export function CustomerOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    apiRequest<Order[]>("GET", "/orders/mine").then((data) => { if (active) setOrders(data); })
      .catch((err) => { if (active) setError(errorMessage(err)); });
    return () => { active = false; };
  }, []);

  async function cancelOrder(orderCode: string) {
    if (!window.confirm(`Bạn muốn hủy đơn ${orderCode}?`)) return;
    setCancelling(orderCode);
    setError("");
    try {
      await apiRequest<void>("POST", `/orders/mine/${encodeURIComponent(orderCode)}/cancel`);
      setOrders((current) => current?.map((order) => order.order_code === orderCode
        ? { ...order, status: "cancelled", status_label: "Đã hủy" } : order) ?? null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCancelling(null);
    }
  }

  return <section aria-labelledby="my-orders-title" className="max-w-xl space-y-4 pt-4">
    <h2 id="my-orders-title" className="font-serif text-2xl font-semibold normal-case">Đơn hàng của tôi</h2>
    {error && <p role="alert" className="text-sm text-mushroom">{error}</p>}
    {orders === null ? !error && <p role="status" className="text-sm">Đang tải đơn hàng…</p> : orders.length === 0 ? <p className="text-sm text-stone-700">Bạn chưa có đơn hàng nào trong tài khoản.</p> : (
      <ul className="space-y-4">{orders.map((order) => <li key={order.order_code} className="rounded-xl border border-copper/25 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><strong>{order.order_code}</strong><span className="rounded-full bg-cream-deep px-3 py-1 text-sm font-semibold text-forest-dark">Hiện tại: {steps.find((step) => step.status === order.status)?.label ?? order.status_label}</span></div>
        <p className="mt-1 text-sm text-stone-600">{new Date(order.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>
        {order.status !== "cancelled" && <ol aria-label="Tiến trình đơn hàng" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {steps.map((step, index) => {
            const current = steps.findIndex((item) => item.status === order.status);
            return <li key={step.status} aria-current={index === current ? "step" : undefined} className={`rounded-lg border px-2 py-2 text-xs ${index === current ? "border-forest-dark bg-forest-dark text-white" : index < current ? "border-forest-dark/30 bg-cream-deep text-forest-dark" : "border-stone-200 bg-white text-stone-600"}`}>
              <span className="block font-semibold">{index + 1}. {step.label}</span><span className="mt-1 block">{index === current ? "Đang ở bước này" : index < current ? "Đã qua" : "Chưa đến"}</span>
            </li>;
          })}
        </ol>}
        {order.status !== "cancelled" && <div className="mt-4 rounded-lg bg-cream px-3 py-3 text-sm text-forest-dark">
          {order.shipping_eta_min_days !== null && order.shipping_eta_max_days !== null && <p className="font-semibold">Giao nhanh · Khoảng {order.shipping_eta_min_days}–{order.shipping_eta_max_days} ngày làm việc sau khi gửi hàng</p>}
          <p className="mt-1">Đơn vị vận chuyển: {order.shipping_carrier_label ?? (order.status === "shipping" || order.status === "completed" ? "Chưa cập nhật" : "Cửa hàng sẽ chọn khi giao hàng")}</p>
        </div>}
        <ul className="mt-3 divide-y divide-stone-200">{order.items.map((item) => <li key={item.sku} className="flex items-center gap-3 py-3">
          {item.image ? <img src={resolveMediaUrl(item.image)} alt="" className="size-16 shrink-0 rounded-lg bg-cream-deep object-cover" /> : <div aria-hidden="true" className="size-16 shrink-0 rounded-lg bg-cream-deep" />}
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{item.name}</p><p className="text-sm text-stone-600">Số lượng: {Number(item.quantity)}</p></div>
          <span className="shrink-0 text-sm font-semibold tabular-nums">{Number(item.line_total).toLocaleString("vi-VN")} ₫</span>
        </li>)}</ul>
        <p className="border-t border-stone-200 pt-3 text-right font-semibold">Tổng tiền sản phẩm: {Number(order.total_amount).toLocaleString("vi-VN")} ₫</p>
        {order.shipping_fee_estimate !== null && <div className="mt-1 text-right text-sm text-stone-700"><p>Phí giao hàng tạm tính: {Number(order.shipping_fee_estimate).toLocaleString("vi-VN")} ₫</p><p className="font-semibold">Tổng tạm tính: {(Number(order.total_amount) + Number(order.shipping_fee_estimate)).toLocaleString("vi-VN")} ₫</p></div>}
        {order.status === "pending" && <div className="mt-3 flex justify-end"><button type="button" disabled={cancelling !== null} onClick={() => cancelOrder(order.order_code)} className="min-h-11 rounded-full border border-mushroom px-5 text-sm font-semibold text-mushroom hover:bg-mushroom hover:text-white disabled:opacity-50">{cancelling === order.order_code ? "Đang hủy…" : "Hủy đơn hàng"}</button></div>}
      </li>)}</ul>
    )}
  </section>;
}
