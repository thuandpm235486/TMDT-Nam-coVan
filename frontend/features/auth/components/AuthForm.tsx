"use client";

import Link from "next/link";
import { Eye, EyeOff, LoaderCircle, ArrowRight } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { apiRequest, errorMessage } from "@/shared/http";
import { TextField } from "@/shared/ui/TextField";
import { login } from "../service";

type Fields = "name" | "email" | "password" | "confirm";
const empty = { name: "", email: "", password: "", confirm: "" };

export function AuthForm({ staff = false, onSuccess }: { staff?: boolean; onSuccess: () => void }) {
  const [register, setRegister] = useState(false);
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Partial<Record<Fields, string>>>({});
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const lock = useRef(false);
  const summary = useRef<HTMLDivElement>(null);

  function validate(field: Fields) {
    const value = values[field];
    if (field === "name" && register && value.trim().length < 2) return "Nhập họ tên từ 2 ký tự.";
    if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return "Nhập địa chỉ email hợp lệ.";
    if (field === "password" && (!value || (register && value.length < 8))) return register ? "Mật khẩu cần ít nhất 8 ký tự." : "Vui lòng nhập mật khẩu.";
    if (field === "confirm" && register && value !== values.password) return "Mật khẩu nhập lại chưa khớp.";
    return undefined;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const fields: Fields[] = register ? ["name", "email", "password", "confirm"] : ["email", "password"];
    const issues = Object.fromEntries(fields.map(f => [f, validate(f)]));
    setErrors(issues);
    setMessage("");
    setSuccess("");
    if (Object.values(issues).some(Boolean)) {
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      if (register) {
        await apiRequest("POST", "/auth/register", { full_name: values.name.trim(), email: values.email.trim(), password: values.password });
        setRegister(false);
        setValues(v => ({ ...v, password: "", confirm: "" }));
        setSuccess("Tạo tài khoản thành công. Bạn có thể đăng nhập ngay.");
      } else {
        await login({email: values.email.trim(), password: values.password});
        onSuccess();
      }
    } catch (err) {
      setMessage(errorMessage(err));
      requestAnimationFrame(() => summary.current?.focus());
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  function field(key: Fields, label: string, type: string, autoComplete: string, hint?: string) {
    return <TextField id={`auth-${key}`} name={key} label={label} type={type} autoComplete={autoComplete}
      required disabled={busy} maxLength={key === "name" ? 100 : key === "email" ? 254 : 72}
      autoCapitalize={key === "name" ? "words" : "none"} spellCheck={false} value={values[key]}
      hint={hint} error={errors[key]} className={`h-12 rounded-xl border-stone-300 text-base shadow-none focus:border-forest focus:ring-forest/15 ${key === "password" ? "pr-14" : ""}`}
      onBlur={() => setErrors(e => ({...e, [key]: validate(key)}))}
      onChange={e => { setValues(v => ({...v, [key]: e.target.value})); setErrors(old => ({...old, [key]: undefined})); }} />;
  }

  return <div>
    <p className="mb-3 text-sm font-medium text-mushroom">{staff ? "Dành cho nhân viên" : "Tài khoản Mộc Chi Thảo"}</p>
    <h1 className="font-serif text-4xl font-semibold normal-case leading-tight sm:text-5xl">{register ? "Tạo tài khoản" : "Chào mừng trở lại"}</h1>
    <p className="mt-4 text-base leading-relaxed text-stone-600">{register ? "Đăng ký để lưu thông tin và theo dõi đơn hàng thuận tiện hơn." : staff ? "Đăng nhập để bắt đầu công việc của bạn." : "Đăng nhập để tiếp tục mua sắm cùng chúng tôi."}</p>
    <form noValidate onSubmit={submit} className="mt-8 space-y-5" aria-busy={busy}>
      {(message || Object.values(errors).some(Boolean)) && <div ref={summary} tabIndex={-1} role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p className="font-medium">{message || "Vui lòng kiểm tra thông tin bên dưới."}</p>
        <ul>{Object.entries(errors).filter(([,v]) => v).map(([key, text]) => <li key={key} className="mt-1"><a className="underline" href={`#auth-${key}`}>{text}</a></li>)}</ul>
      </div>}
      {success && <p role="status" className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-forest">{success}</p>}
      {register && field("name", "Họ và tên", "text", "name")}
      {field("email", "Email", "email", "username")}
      <div className="relative">
        {field("password", "Mật khẩu", visible ? "text" : "password", register ? "new-password" : "current-password", register ? "Từ 8 đến 72 ký tự." : undefined)}
        <button type="button" disabled={busy} aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"} aria-pressed={visible}
          className="absolute right-1 top-7 flex size-11 items-center justify-center rounded-lg text-stone-600 hover:bg-cream focus-visible:outline-forest" onClick={() => setVisible(v => !v)}>
          {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
        </button>
      </div>
      {register && field("confirm", "Nhập lại mật khẩu", visible ? "text" : "password", "new-password")}
      <button disabled={busy} type="submit" className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-mushroom px-5 py-3 text-base font-semibold text-white transition-colors hover:bg-mushroom-dark focus-visible:outline-mushroom disabled:opacity-60">
        {busy ? <><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> Đang xử lý…</> : <>{register ? "Tạo tài khoản" : "Đăng nhập"}<ArrowRight className="size-4" aria-hidden="true" /></>}
      </button>
    </form>
    {!staff && <p className="mt-6 text-center text-sm text-stone-600">{register ? "Đã có tài khoản?" : "Chưa có tài khoản?"} <button disabled={busy} type="button" className="min-h-11 font-semibold text-mushroom underline underline-offset-4" onClick={() => {setRegister(v => !v); setValues(v => ({...v, password: "", confirm: ""})); setVisible(false); setErrors({}); setMessage(""); setSuccess("");}}>{register ? "Đăng nhập" : "Đăng ký ngay"}</button></p>}
    <div className="mt-8 border-t border-stone-200 pt-5 text-center"><Link className="inline-flex min-h-11 items-center text-sm text-stone-600 underline underline-offset-4 hover:text-mushroom" href={staff ? "/tai-khoan" : "/admin-login"}>{staff ? "Đăng nhập tài khoản mua hàng" : "Đăng nhập dành cho nhân viên"}</Link></div>
  </div>;
}
