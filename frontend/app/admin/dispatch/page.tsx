"use client";
import { useEffect, useState } from "react";
import { apiRequest, errorMessage } from "@/shared/http";

type Ticket = { id: number; code: string; lines: { sku: string; lot: string; quantity: number; unit: string }[] };

export default function DispatchPage() {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [carriers, setCarriers] = useState<Record<number,string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [revision, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    setTickets(null);
    setMessage("");
    apiRequest<Ticket[]>("GET", "/warehouses/dispatch").then(rows => { if (active) setTickets(rows); })
      .catch(err => { if (active) setMessage(errorMessage(err)); });
    return () => { active = false; };
  }, [revision]);
  async function ship(ticket: Ticket) {
    setBusy(ticket.id);
    try {
      await apiRequest("POST", "/warehouses/dispatch/" + ticket.id, {carrier: carriers[ticket.id]});
      setTickets(rows => rows?.filter(r => r.id !== ticket.id) ?? []);
      setMessage("Đã xuất giao " + ticket.code);
    } catch (err) { setMessage(errorMessage(err)); }
    finally { setBusy(null); }
  }
  return <section className="mx-auto max-w-4xl space-y-4">
    <div className="flex justify-between"><h1 className="text-2xl">Phiếu xuất giao</h1><button className="rounded border px-3" disabled={busy !== null} onClick={() => refresh(n => n+1)}>Làm mới</button></div>
    {message && <p role="status">{message}</p>}
    {tickets === null && !message && <p>Đang tải phiếu…</p>}{tickets?.length === 0 && <p>Không còn phiếu chờ xuất.</p>}
    {tickets?.map(t => <article className="space-y-3 rounded-xl border bg-white p-5" key={t.id}>
      <h2>{t.code}</h2><ul>{t.lines.map(l => <li key={l.sku+l.lot}>{l.sku} · Lô {l.lot} · {Number(l.quantity)} {l.unit}</li>)}</ul>
      <div className="flex flex-wrap gap-3"><label>Đơn vị giao hàng <select className="rounded border p-2" value={carriers[t.id] || ""} onChange={e => setCarriers({...carriers, [t.id]: e.target.value})}>
        <option value="">Chọn đơn vị</option><option value="ghn">Giao Hàng Nhanh</option><option value="ghtk">Giao Hàng Tiết Kiệm</option>
      </select></label><button className="rounded bg-forest-dark px-3 text-white disabled:opacity-50" disabled={busy !== null || !carriers[t.id]} onClick={() => ship(t)}>Xác nhận xuất giao</button></div>
    </article>)}</section>;
}
