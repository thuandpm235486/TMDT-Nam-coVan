import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogo } from "@/features/storefront/components/BrandLogo";

export function AuthLayout({ children, staff = false }: { children: ReactNode; staff?: boolean }) {
  return <main className="min-h-svh bg-cream text-forest-dark lg:grid lg:grid-cols-2">
    <aside className="relative hidden min-h-svh overflow-hidden bg-forest-dark lg:flex lg:flex-col lg:justify-between">
      <Image src="/images/hero-linh-chi-sp1.webp" alt="" fill priority sizes="50vw" className="object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-forest-dark/85 via-forest-dark/20 to-forest-dark/95" />
      <Link href="/" className="relative m-10 flex w-fit items-center gap-3 text-cream">
        <BrandLogo className="size-16" /><span className="text-lg font-semibold">Mộc Chi Thảo</span>
      </Link>
      <div className="relative p-10 pb-16 xl:p-16">
        <p className="mb-5 text-sm tracking-widest text-copper-light">MỘC CHI THẢO</p>
        <p className="max-w-lg font-serif text-5xl leading-tight text-cream xl:text-6xl">{staff ? "Mỗi ngày, cùng chăm chút cửa hàng." : "Chút an lành\ntừ thiên nhiên."}</p>
        <p className="mt-6 max-w-sm text-base leading-relaxed text-cream/90">{staff ? "Không gian làm việc dành cho đội ngũ Mộc Chi Thảo." : "Lưu thông tin mua hàng và theo dõi những đơn hàng của bạn."}</p>
      </div>
    </aside>
    <section className="flex min-h-svh flex-col px-5 py-6 sm:px-10 lg:px-12 xl:px-20">
      <Link href="/" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-forest hover:text-mushroom"><ArrowLeft className="size-4" aria-hidden="true" /> Về cửa hàng</Link>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-8 sm:py-12">
        <Link href="/" className="mb-8 flex w-fit items-center gap-3 lg:hidden"><BrandLogo className="size-14" /><span className="font-semibold">Mộc Chi Thảo</span></Link>
        {children}
      </div>
      <p className="text-center text-xs text-stone-600">© Mộc Chi Thảo</p>
    </section>
  </main>;
}
