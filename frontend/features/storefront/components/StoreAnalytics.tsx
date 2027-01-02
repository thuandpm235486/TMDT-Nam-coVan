"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { recordVisit } from "../visit";

const id = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID;
declare global {
  interface Window { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] }
}
export function StoreAnalytics() {
  const path = usePathname();
  useEffect(() => {
    if (path && !path.startsWith("/admin")) void recordVisit();
  }, [path]);
  const enabled = id && /^G-[A-Z0-9]+$/.test(id) && path && !path.startsWith("/admin");
  useEffect(() => {
    if (!enabled) return;
    if (!window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer!.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", id, { send_page_view: false });
    }
    const page = new URL(path, window.location.origin);
    for (const [key, value] of new URLSearchParams(window.location.search)) {
      if (key.startsWith("utm_")) page.searchParams.set(key, value);
    }
    window.gtag("event", "page_view", { page_location: page.href });
  }, [enabled, path]);
  return enabled ? <Script src={"https://www.googletagmanager.com/gtag/js?id=" + id} strategy="afterInteractive" /> : null;
}
