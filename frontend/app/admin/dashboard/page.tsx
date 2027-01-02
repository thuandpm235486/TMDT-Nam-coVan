"use client";

import { ArrowDownToLine, ArrowRight, Boxes, ClipboardList, PackageCheck, RefreshCw, Truck } from "lucide-react";
import Link from "next/link";
import { ShopReport } from "./ShopReport";
import RevenuePage from "../revenue/page";
import { useEffect, useState } from "react";
import { useSession } from "@/features/auth/hooks/useSession";
import { apiRequest, errorMessage } from "@/shared/http";

type Order = { id: number; order_code: string; status: string; status_label: string; total_amount: string; created_at: string; completed_at: string | null };
type Lot = { available_quantity: string | number };
type DashboardData = { orders: Order[] | null; lots: Lot[] | null };

const statuses: Record<string, string> = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận", shipping: "Đang giao", completed: "Hoàn thành", cancelled: "Đã hủy" };
const money = (value: number) => `${value.toLocaleString("vi-VN")} ₫`;
const date = (value: string) => new Date(value).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

function exportCompletedOrders(orders: Order[]) {
  const cell = (value: string) => `"${(/^[\s\t\r\n]*[=+@-]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;
  const rows = [["Mã đơn", "Ngày đặt", "Ngày hoàn thành", "Trạng thái", "Tiền sản phẩm (đ)"]];
  for (const order of orders.filter((item) => item.status === "completed")) {
    rows.push([order.order_code, date(order.created_at), order.completed_at ? date(order.completed_at) : "", "Hoàn thành", String(order.total_amount)]);
  }
  const blob = new Blob(["\ufeff", rows.map((row) => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "don-hang-hoan-thanh.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export default function DashboardPage() {
  const { user } = useSession();
  const canOrders = user?.permissions.includes("orders:view") ?? false;
  const canStock = user?.permissions.includes("warehouse:view") ?? false;
  const canRevenue = user?.permissions.includes("finance:view") ?? false;
  const canCreate = user?.permissions.includes("orders:create") ?? false;
  const canShip = user?.permissions.includes("orders:ship") ?? false;
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    Promise.all([
      canOrders ? apiRequest<Order[]>("GET", "/orders") : Promise.resolve(null),
      canStock ? apiRequest<Lot[]>("GET", "/inventory/lots?include_empty=true") : Promise.resolve(null),
    ]).then(([orders, lots]) => { if (active) setData({ orders, lots }); })
      .catch((err) => { if (active) setError(errorMessage(err)); });
    return () => { active = false; };
  }, [canOrders, canStock, revision]);

  const orders = data?.orders;
  const count = (status: string) => orders?.filter((order) => order.status === status).length ?? 0;
  const completed = orders?.filter((order) => order.status === "completed") ?? [];
  const completedTotal = completed.reduce((sum, order) => sum + Number(order.total_amount), 0);
  const availableLots = data?.lots?.filter((lot) => Number(lot.available_quantity) > 0).length ?? 0;
  const nextStatus = canShip && !canCreate ? "confirmed" : "pending";
  if (canRevenue && !canOrders && !canStock) return <RevenuePage />;

  return <div className="mx-auto max-w-6xl space-y-6 pb-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-sm text-slate-600">Xin chào, {user?.fullName || "bạn"}</p><h1 className="mt-1 text-2xl font-semibold normal-case text-forest-dark">Tổng quan cửa hàng</h1><p className="mt-1 text-sm text-slate-600">Theo dõi công việc và số liệu của bạn tại đây.</p></div>
      <button type="button" onClick={() => setRevision((value) => value + 1)} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw className="size-4" aria-hidden="true" /> Làm mới</button>
    </div>
    {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Không tải được số liệu: {error}. Hãy thử làm mới.</div> : !data ? <p role="status" className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Đang tải số liệu…</p> : <>
      {orders && <section aria-labelledby="order-heading" className="overflow-hidden rounded-xl border border-[#d9e3dc] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4"><div><h2 id="order-heading" className="text-base font-semibold normal-case text-forest-dark">Đơn hàng</h2><p className="mt-0.5 text-xs text-slate-600">{orders.length.toLocaleString("vi-VN")} đơn trong hệ thống</p></div><Link href="/admin/orders" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-mushroom hover:underline">Xem tất cả <ArrowRight className="size-4" aria-hidden="true" /></Link></div>
        <div className="grid grid-cols-2 divide-x divide-slate-100 md:grid-cols-4">{(["pending", "confirmed", "shipping", "completed"] as const).map((status) => <Link key={status} href={`/admin/orders?status=${status}`} className="min-w-0 px-5 py-4 transition-colors hover:bg-cream/70"><span className="block text-sm text-slate-600">{statuses[status]}</span><strong className="mt-1 block text-2xl font-semibold tabular-nums text-forest-dark">{count(status).toLocaleString("vi-VN")}</strong></Link>)}</div>
        <div className="border-t border-slate-100 bg-cream/40 px-5 py-2.5 text-xs text-slate-600">Đã hủy: {count("cancelled").toLocaleString("vi-VN")} đơn</div>
      </section>}

      {user?.role === "super_admin" && <ShopReport revision={revision} />}
      {user?.permissions.includes("warehouse:dispatch") && !canOrders && <Link className="inline-flex rounded-lg bg-forest-dark px-4 py-3 text-white" href="/admin/dispatch">Mở phiếu chờ xuất giao</Link>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(250px,1fr)]">
        {orders && <section aria-labelledby="recent-heading" className="overflow-hidden rounded-xl border border-slate-200 bg-white"><div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4"><div><h2 id="recent-heading" className="text-base font-semibold normal-case text-forest-dark">Đơn gần đây</h2><p className="mt-0.5 text-xs text-slate-600">5 đơn mới nhất</p></div><Link href="/admin/orders" className="text-sm font-semibold text-mushroom hover:underline">Xem tất cả</Link></div>
          {orders.length === 0 ? <p className="px-5 py-8 text-sm text-slate-600">Chưa có đơn hàng nào.</p> : <ul className="divide-y divide-slate-100">{orders.slice(0, 5).map((order) => <li key={order.id}><Link href={`/admin/orders?order=${order.id}`} className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-3 hover:bg-slate-50"><div><p className="text-sm font-semibold text-forest-dark">{order.order_code}</p><p className="mt-0.5 text-xs text-slate-600">{date(order.created_at)} · {statuses[order.status] ?? order.status_label}</p></div><span className="text-sm font-semibold tabular-nums text-slate-800">{money(Number(order.total_amount))}</span></Link></li>)}</ul>}
        </section>}
        <div className="space-y-5">
          <section aria-labelledby="work-heading" className="rounded-xl border border-slate-200 bg-white p-5"><h2 id="work-heading" className="text-base font-semibold normal-case text-forest-dark">Công việc của bạn</h2><p className="mt-1 text-xs leading-5 text-slate-600">Truy cập nhanh các chức năng theo quyền tài khoản.</p><div className="mt-3 divide-y divide-slate-100">
            {orders && <Link href={`/admin/orders?status=${nextStatus}`} className="flex min-h-12 items-center gap-3 py-2 text-sm font-medium text-slate-800 hover:text-mushroom"><ClipboardList className="size-4 text-copper" aria-hidden="true" /><span className="flex-1">{nextStatus === "confirmed" ? "Đơn chờ xuất giao" : "Đơn chờ xác nhận"}</span><span className="tabular-nums text-slate-600">{count(nextStatus)}</span><ArrowRight className="size-4" aria-hidden="true" /></Link>}
            {canCreate && <Link href="/admin/orders?create=1" className="flex min-h-12 items-center gap-3 py-2 text-sm font-medium text-slate-800 hover:text-mushroom"><PackageCheck className="size-4 text-copper" aria-hidden="true" /><span className="flex-1">Tạo đơn hàng</span><ArrowRight className="size-4" aria-hidden="true" /></Link>}
            {canStock && <Link href="/admin/inventory" className="flex min-h-12 items-center gap-3 py-2 text-sm font-medium text-slate-800 hover:text-mushroom"><Boxes className="size-4 text-copper" aria-hidden="true" /><span className="flex-1">Xem tồn kho</span><ArrowRight className="size-4" aria-hidden="true" /></Link>}
            {canShip && canCreate && <Link href="/admin/orders?status=confirmed" className="flex min-h-12 items-center gap-3 py-2 text-sm font-medium text-slate-800 hover:text-mushroom"><Truck className="size-4 text-copper" aria-hidden="true" /><span className="flex-1">Đơn chờ xuất giao</span><span className="tabular-nums text-slate-600">{count("confirmed")}</span><ArrowRight className="size-4" aria-hidden="true" /></Link>}
          </div></section>
          {canRevenue && orders && <section aria-labelledby="value-heading" className="rounded-xl bg-forest-dark p-5 text-cream"><h2 id="value-heading" className="text-sm font-semibold normal-case text-copper-light">Đơn đã hoàn thành</h2><p className="mt-2 text-2xl font-semibold tabular-nums">{money(completedTotal)}</p><p className="mt-1 text-xs leading-5 text-cream/90">Tiền sản phẩm của {completed.length} đơn; chưa gồm phí giao và chưa đối soát thanh toán.</p><button type="button" onClick={() => exportCompletedOrders(orders)} disabled={completed.length === 0} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-cream/50 px-3 text-sm font-semibold hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"><ArrowDownToLine className="size-4" aria-hidden="true" /> Tải CSV đơn hoàn thành</button></section>}
          {data.lots && <section aria-labelledby="stock-heading" className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex items-center justify-between gap-2"><h2 id="stock-heading" className="text-base font-semibold normal-case text-forest-dark">Tồn kho</h2><Link href="/admin/inventory" className="text-sm font-semibold text-mushroom hover:underline">Chi tiết</Link></div><p className="mt-3 text-sm text-slate-600"><strong className="text-lg tabular-nums text-forest-dark">{availableLots}</strong> lô còn hàng trên {data.lots.length} lô theo dõi</p></section>}
        </div>
      </div>
    </>}
  </div>;
}
