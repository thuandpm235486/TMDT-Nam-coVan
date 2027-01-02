"use client";
import { useEffect, useState } from "react";
import { apiRequest, errorMessage } from "@/shared/http";

type Summary = { total: number; orders: number; days: { day: string; orders: number; amount: number }[] };
const sources = { all: "Tất cả nguồn", demo: "Thử nghiệm", live: "Vận hành" };
type Source = keyof typeof sources;
const currency = (n: number) => n.toLocaleString("vi-VN") + " ₫";
type ReportRow = { period: string; orders: number; amount: number };
function displayPeriod(period: string) {
  return period.split("-").reverse().join("/");
}

function exportReport(rows: ReportRow[], data: Summary, label: string, start: string, end: string, source: Source) {
  const rowsCsv = [
    [label, "Nguồn dữ liệu", "Số đơn hoàn thành", "Doanh thu sản phẩm (VND)"],
    ...rows.map(row => [displayPeriod(row.period), sources[source], row.orders, row.amount]),
    ["Tổng cộng", sources[source], data.orders, data.total],
  ];
  const file = new Blob(["\uFEFF", rowsCsv.map(row => row.join(",")).join("\r\n")], {type: "text/csv;charset=utf-8"});
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bao-cao-doanh-thu-${source}-${label === "Ngày" ? "ngay" : "thang"}-${start || "dau-ky"}-${end || "cuoi-ky"}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function RevenuePage() {
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [group, setGroup] = useState("day");
  const [source, setSource] = useState<Source>("all");
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ source });
    if (start) params.set("start", start);
    if (end) params.set("end", end);
    setData(null);
    setError("");
    if (start && end && start > end) {
      setError("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.");
      return;
    }
    apiRequest<Summary>("GET", "/reports/revenue?" + params)
      .then(result => { if (active) setData(result); })
      .catch(err => { if (active) setError(errorMessage(err)); });
    return () => { active = false; };
  }, [start, end, source, revision]);
  const periods = new Map<string, ReportRow>();
  for (const day of data?.days ?? []) {
    const period = group === "day" ? day.day : day.day.slice(0, 7);
    const row = periods.get(period) ?? {period, orders: 0, amount: 0};
    row.amount = Math.round((row.amount + day.amount) * 100) / 100;
    row.orders += day.orders;
    periods.set(period, row);
  }
  const rows = [...periods.values()];
  const peak = rows.reduce((max, row) => Math.max(max, row.amount), 1);
  const label = group === "day" ? "Ngày" : "Tháng";
  return <section className="mx-auto max-w-5xl space-y-5 rounded-xl border bg-white p-6">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold normal-case text-forest-dark">Báo cáo doanh thu</h1>
      <button className="rounded-lg bg-forest-dark px-4 py-2.5 font-medium text-white disabled:opacity-50" disabled={!data?.orders || !!error}
        onClick={() => data && exportReport(rows, data, label, start, end, source)}>Tải báo cáo CSV</button>
    </div>
    <p className="text-slate-600">Giá trị sản phẩm theo ngày hoàn thành đơn (giờ Việt Nam), chưa gồm phí giao hàng.</p>
    <div className="flex flex-wrap items-end gap-4">
      <label className="grid gap-1">Từ ngày<input className="rounded border p-2" type="date" value={start} max={end || undefined} onChange={e => setStart(e.target.value)}/></label>
      <label className="grid gap-1">Đến ngày<input className="rounded border p-2" type="date" value={end} min={start || undefined} onChange={e => setEnd(e.target.value)}/></label>
      <label className="grid gap-1">Nguồn dữ liệu<select className="rounded border bg-white p-2" value={source} onChange={e => setSource(e.target.value as Source)}>
        {Object.entries(sources).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
      <label className="grid gap-1">Tổng hợp theo<select className="rounded border p-2" value={group} onChange={e => setGroup(e.target.value)}>
        <option value="day">Ngày</option><option value="month">Tháng</option>
      </select></label>
      <button className="rounded border px-3 py-2" onClick={() => refresh(n => n+1)}>Làm mới</button>
    </div>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Đang tải báo cáo…</p> : <>
      <dl className="grid gap-4 rounded-xl bg-forest-dark p-5 text-white sm:grid-cols-3">
        <div><dt>Doanh thu sản phẩm</dt><dd className="mt-1 text-xl font-semibold">{currency(data.total)}</dd></div>
        <div><dt>Đơn hoàn thành</dt><dd className="mt-1 text-xl font-semibold">{data.orders}</dd></div>
        <div><dt>Trung bình mỗi đơn</dt><dd className="mt-1 text-xl font-semibold">{data.orders ? currency(Math.round(data.total / data.orders)) : "—"}</dd></div>
      </dl>
      {rows.length ? <div className="overflow-x-auto"><table className="w-full text-left tabular-nums">
        <thead><tr><th className="pb-3">{label} hoàn thành</th><th>Số đơn</th><th className="text-right">Doanh thu</th></tr></thead>
        <tbody>{rows.map(row => <tr className="border-t" key={row.period}>
          <td className="py-3">{displayPeriod(row.period)}</td>
          <td>{row.orders}</td>
          <td className="text-right">
            <div className="flex items-center justify-end gap-4">
              <div aria-hidden="true" className="hidden h-2 max-w-48 flex-1 rounded-full bg-slate-100 sm:block">
                <div className="h-full rounded-full bg-teal-700" style={{width: 100 * row.amount / peak + "%"}} />
              </div>
              <span className="whitespace-nowrap sm:min-w-28">{currency(row.amount)}</span>
            </div>
          </td>
        </tr>)}</tbody>
      </table></div> : <p>Chưa có đơn hoàn thành trong kỳ.</p>}
    </>}
  </section>;
}
