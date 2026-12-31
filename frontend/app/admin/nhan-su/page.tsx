"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest, errorMessage } from "@/shared/http";

type Staff = { id: number; email: string; full_name: string; role: string; role_name: string; is_active: boolean };
const roles = [
  ["accountant_qc", "Nhân viên kế toán"],
  ["warehouse_keeper", "Nhân viên kho"],
  ["sales_cs", "Nhân viên bán hàng"],
] as const;

export default function StaffPage() {
  const [users, setUsers] = useState<Staff[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { setUsers((await apiRequest<Staff[]>("GET", "/users")).filter((user) => user.is_active && (user.role === "super_admin" || roles.some(([code]) => code === user.role)))); }
    catch (error) { setMessage(errorMessage(error)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setMessage("");
    try {
      await apiRequest("POST", "/users", { full_name: fields.get("name"), email: fields.get("email"), password: fields.get("password"), role_code: fields.get("role") });
      form.reset(); setMessage("Đã tạo tài khoản nhân viên."); await load();
    } catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); }
  }
  const input = "mt-1 block min-h-10 w-full rounded-lg border border-slate-300 px-3";
  return <main className="mx-auto max-w-5xl space-y-6 p-6">
    <h1 className="text-2xl font-semibold">Nhân sự và phân quyền</h1>
    <p className="text-sm text-slate-600">Chủ shop tạo tài khoản nhân viên và chọn vai trò phù hợp.</p>
    <form onSubmit={submit} className="grid gap-4 rounded-xl border bg-white p-5 sm:grid-cols-2">
      <label className="text-sm">Họ tên<input name="name" required maxLength={100} className={input} /></label>
      <label className="text-sm">Email<input name="email" type="email" required className={input} /></label>
      <label className="text-sm">Mật khẩu<input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" className={input} /></label>
      <label className="text-sm">Vai trò<select name="role" className={input}>{roles.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button disabled={busy} className="min-h-10 w-fit rounded-lg bg-brand px-5 text-white disabled:opacity-50">{busy ? "Đang tạo…" : "Tạo nhân viên"}</button>
      {message && <p role="status" className="text-sm">{message}</p>}
    </form>
    <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><thead><tr><th className="p-3">Họ tên</th><th className="p-3">Email</th><th className="p-3">Vai trò</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} className="border-t"><td className="p-3">{user.full_name}</td><td className="p-3">{user.email}</td><td className="p-3">{roles.find(([code]) => code === user.role)?.[1] ?? user.role_name}</td></tr>)}</tbody></table></div>
  </main>;
}
