"use client";

import { useEffect, useState } from "react";
import { apiRequest, errorMessage } from "@/shared/http";

type Line = { order: string; sku: string; name: string; status: string; amount: number; source: string; channel: string };
type Report = {
  traffic: {channel: string; source: string; sessions: number; converted: number}[];
  lines: Line[];
  customers: { name: string; source: string; orders: number; segment: string; gift: boolean }[];
  stock: { sku: string; available: number; low: boolean; threshold: number }[];
};
const states = [
  ["pending", "Chờ xác nhận", "#c69143"], ["confirmed", "Đã xác nhận", "#23746a"],
  ["shipping", "Đang giao", "#5784ac"], ["completed", "Hoàn thành", "#294733"],
  ["cancelled", "Đã hủy", "#ab5952"],
];
const panel = "rounded-xl border border-slate-200 bg-white p-5";
const channels: Record<string,string> = { direct: "Trực tiếp", search: "Tìm kiếm", social: "Mạng xã hội", email: "Email", referral: "Giới thiệu", campaign: "Chiến dịch" };
const fmt = (n: number) => n.toLocaleString("vi-VN");
const looker = process.env.NEXT_PUBLIC_LOOKER_REPORT_URL;

export function ShopReport({ revision }: { revision: number }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");
  const [channel, setChannel] = useState("");
  const [sku, setSku] = useState("");
  const [segment, setSegment] = useState("");
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const result = await apiRequest<Report>("GET", "/reports/shop");
        if (active) { setReport(result); setError(""); }
      } catch (e) { if (active) setError(errorMessage(e)); }
    }
    refresh();
    const id = setInterval(refresh, 60000);
    return () => { active = false; clearInterval(id); };
  }, [revision]);
  if (error) return <p role="alert">{error}</p>;
  if (!report) return <p>Đang tải biểu đồ…</p>;
  const lines = report.lines.filter(l => (!source || source === l.source) && (!channel || channel === l.channel) && (!sku || sku === l.sku));
  const orders = new Map(lines.map(l => [l.order, l.status]));
  let angle = 0;
  const slices = states.map(([code, label, color]) => {
    const count = [...orders.values()].filter(s => s === code).length;
    const start = angle;
    angle += count * 360 / (orders.size || 1);
    return { label, color, count, stop: color + " " + start + "deg " + angle + "deg" };
  });
  const revenue = new Map<string, number>();
  lines.filter(l => l.status === "completed").forEach(l => revenue.set(l.sku, (revenue.get(l.sku) || 0) + l.amount));
  const peak = Math.max(1, ...revenue.values());
  const low = report.stock.filter(p => p.low);
  const traffic = report.traffic.filter(row => !source || row.source === source);
  const customers = report.customers.filter(c => (!source || c.source === source) && (!segment || (segment === "Mua quà" ? c.gift : c.segment === segment)));
  function filter(label: string, value: string, set: (s: string) => void, choices: string[]) {
    return <label className="grid gap-1 text-xs text-slate-600">{label}<select className="rounded border bg-white p-2 text-sm" value={value} onChange={e => set(e.target.value)}><option value="">Tất cả</option>{choices.map(c => <option key={c}>{c}</option>)}</select></label>;
  }
  return <section className="space-y-4">
    <div className="flex flex-wrap items-end gap-4"><h2 className="mr-auto text-xl">Thống kê bán hàng</h2>
      {filter("Nguồn dữ liệu", source, setSource, ["Thử nghiệm", "Vận hành"])}
      {filter("Kênh đặt hàng", channel, setChannel, ["Website", "WooCommerce", "Nội bộ"])}
      {filter("SKU", sku, setSku, [...new Set(report.lines.map(l => l.sku))].sort())}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <article className={panel}><h3>Trạng thái của {orders.size} đơn hàng</h3>
        <div className="mt-5 flex flex-wrap items-center gap-6"><div aria-hidden="true" className="size-36 rounded-full" style={{ background: orders.size ? "conic-gradient(" + slices.map(s => s.stop).join(",") + ")" : "#e2e8f0" }} />
        <ul>{slices.map(s => <li key={s.label} className="flex items-center gap-2 py-1"><i className="size-3 rounded" style={{background:s.color}}/>{s.label}<strong className="ml-auto pl-4">{s.count}</strong></li>)}</ul></div>
      </article>
      <article className={panel}><h3>Giá trị sản phẩm trong đơn hoàn thành</h3>
        {!revenue.size ? <p className="mt-4">Chưa có đơn hoàn thành theo bộ lọc.</p> : <div className="mt-6 flex gap-4 overflow-x-auto">{[...revenue.entries()].sort((a,b) => b[1]-a[1]).map(([key,value]) => <div key={key} className="flex min-w-24 flex-col items-center justify-end gap-2"><strong>{fmt(value)} ₫</strong><div className="w-10 rounded-t bg-teal-700" style={{height: 112*value/peak}}/><small>{key}</small></div>)}</div>}
      </article>
      <article className={panel}><h3>Khách có đơn hoàn thành</h3>{filter("Nhóm khách", segment, setSegment, ["Mới","Quay lại","Mua quà"])}
        <ul className="mt-3 max-h-64 overflow-auto">{customers.map((c,i) => <li className="border-t py-2" key={i}>{c.name} · {c.segment}{c.gift && " · Mua quà"} · {c.orders} đơn · {c.source}</li>)}</ul>{!customers.length && <p>Chưa có khách trong nhóm.</p>}
      </article>
      <article className={panel}><h3>Cảnh báo tồn khả dụng toàn kho</h3><ul className="mt-3">{low.map(p => <li key={p.sku} className="border-t py-2">{p.sku} · Còn {fmt(p.available)} · Ngưỡng {fmt(p.threshold)}</li>)}</ul>{!low.length && <p>Các SKU đều trên ngưỡng nhập hàng.</p>}</article>
    </div>
    <article className={panel}><h3>Truy cập và chuyển đổi theo kênh</h3>
      {traffic.length ? <table className="my-3 w-full text-left text-sm"><thead><tr>{["Kênh", "Nguồn", "Phiên", "Phiên đặt hàng", "Tỷ lệ"].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{traffic.map(r => <tr key={r.channel+r.source}><td>{channels[r.channel]}</td><td>{r.source}</td><td>{r.sessions}</td><td>{r.converted}</td><td>{fmt(100*r.converted/r.sessions)}%</td></tr>)}</tbody></table> :
        <p className="my-3 text-sm">Chưa ghi nhận phiên truy cập cho nguồn đã chọn.</p>}
      {looker && /^https:\/\/lookerstudio\.google\.com\/embed\/reporting\//.test(looker) ?
        <iframe className="mt-3 h-96 w-full" title="Báo cáo traffic và chuyển đổi GA4" loading="lazy" src={looker} /> :
        <p className="mt-2 text-sm text-slate-600">Chưa kết nối báo cáo GA4 / Looker Studio.</p>}
    </article>
  </section>;
}
