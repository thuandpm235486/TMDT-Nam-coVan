"use client";

import { useState, type FormEvent } from "react";
import { apiRequest, ApiError } from "@/shared/http";
import { TextField } from "@/shared/ui/TextField";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    setStatus("sending");
    try {
      await apiRequest<void>("POST", "/contact", {
        name: String(fields.get("name") ?? "").trim(),
        email: String(fields.get("email") ?? "").trim(),
        message: String(fields.get("message") ?? "").trim(),
      });
      form.reset();
      setStatus("sent");
    } catch (err) {
      setError(err instanceof ApiError && err.status === 422
        ? "Kiểm tra họ tên, địa chỉ email và nhập nội dung từ 10 ký tự trở lên."
        : "Chưa gửi được lời nhắn. Bạn thử lại nhé.");
      setStatus("error");
    }
  }

  return (
    <form aria-labelledby="contact-form-title" onSubmit={submit} aria-busy={status === "sending"} className="space-y-5 rounded-2xl border border-copper/25 bg-white p-5 sm:p-7">
      <h2 id="contact-form-title" className="font-serif text-2xl font-semibold normal-case">Gửi lời nhắn</h2>
      <p className="text-sm text-stone-700">Dùng thông tin mẫu khi thử form trên bản local.</p>
      <fieldset disabled={status === "sending"} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Họ và tên" name="name" autoComplete="name" minLength={2} maxLength={100} required className="min-h-11" />
          <TextField label="Email" name="email" type="email" autoComplete="email" maxLength={254} required className="min-h-11" />
        </div>
        <label className="block space-y-1.5 text-sm font-medium text-stone-700">
          <span>Nội dung lời nhắn</span>
          <textarea name="message" rows={5} minLength={10} maxLength={2000} required
            className="w-full resize-y rounded-lg border border-stone-300 bg-white px-3 py-2 text-base" />
        </label>
        <button type="submit" className="min-h-11 rounded-full bg-mushroom px-5 text-sm font-semibold text-white hover:bg-mushroom-dark disabled:opacity-60">
          {status === "sending" ? "Đang gửi…" : "Gửi lời nhắn"}
        </button>
      </fieldset>
      {status === "sent" && <p role="status" className="text-sm font-semibold text-forest">Đã gửi lời nhắn thành công.</p>}
      {status === "error" && <p role="alert" className="text-sm font-semibold text-mushroom">{error}</p>}
    </form>
  );
}
