"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { AuthForm } from "@/features/auth/components/AuthForm";
import { fetchMe, logout } from "@/features/auth/service";
import type { SessionUser } from "@/features/auth/types";
import { getProfile, saveProfile, type Profile } from "@/features/auth/profile";
import { CustomerOrders } from "@/features/storefront/components/CustomerOrders";
import { errorMessage } from "@/shared/http";

export default function AccountPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => { void fetchMe().then(setUser).catch(() => undefined).finally(() => setChecking(false)); }, []);
  useEffect(() => { if (user) void getProfile().then(setProfile).catch((error) => setMessage(errorMessage(error))); }, [user]);

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setMessage("");
    try {
      const updated = await saveProfile({ full_name: String(data.get("name")).trim(), phone: String(data.get("phone")).trim(), address: String(data.get("address")).trim() });
      setProfile(updated); setMessage("Đã lưu thông tin tài khoản.");
    } catch (error) { setMessage(errorMessage(error)); }
    finally { setBusy(false); }
  }

  const input = "mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3 text-forest-dark";
  if (checking) return <AuthLayout><p role="status" className="text-stone-600">Đang mở tài khoản…</p></AuthLayout>;
  if (user) return <StoreInfoPage title="Tài khoản">
    <p>Thông tin này sẽ được điền sẵn khi bạn đặt hàng.</p>
    {profile ? <form onSubmit={updateProfile} className="max-w-xl space-y-4 rounded-xl border border-copper/25 bg-white p-6">
      <p className="text-sm text-stone-700">Email: {profile.email}</p>
      <label className="block text-sm font-semibold">Họ và tên<input name="name" required minLength={2} maxLength={100} defaultValue={profile.full_name} autoComplete="name" className={input} /></label>
      <label className="block text-sm font-semibold">Số điện thoại<input name="phone" maxLength={30} defaultValue={profile.phone} autoComplete="tel" className={input} /></label>
      <label className="block text-sm font-semibold">Địa chỉ giao hàng<input name="address" maxLength={500} defaultValue={profile.address} autoComplete="street-address" className={input} /></label>
      {message && <p role="status" className="text-sm text-mushroom">{message}</p>}
      <button disabled={busy} className="min-h-11 rounded-full bg-forest-dark px-6 font-semibold text-white disabled:opacity-50">{busy ? "Đang lưu…" : "Lưu thông tin"}</button>
    </form> : <p role="status">{message || "Đang tải thông tin…"}</p>}
    {user.role !== "customer" && <Link href="/admin/dashboard" className="block font-semibold text-mushroom underline">Trang quản trị</Link>}
    {user.role === "customer" && <CustomerOrders />}
    <button onClick={() => void logout().then(() => { setUser(null); setMessage("Đã đăng xuất."); })} className="min-h-11 rounded-full bg-mushroom px-6 font-semibold text-white">Đăng xuất</button>
  </StoreInfoPage>;

  return <AuthLayout><AuthForm onSuccess={() => router.push("/")} /></AuthLayout>;
}
