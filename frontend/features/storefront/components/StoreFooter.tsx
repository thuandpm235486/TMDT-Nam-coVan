import { BrandLogo } from "./BrandLogo";
import Link from "next/link";
import { storeChannels } from "../channels";
import { storeNavigation } from "../navigation";
import { MessageCircle } from "lucide-react";
import { siFacebook, siShopee, siTiktok } from "simple-icons";

const socialChannels = [
  { label: "Shopee", href: storeChannels.shopee, icon: siShopee },
  { label: "Facebook", href: storeChannels.facebook, icon: siFacebook },
  { label: "TikTok", href: storeChannels.tiktok, icon: siTiktok },
];

export interface StoreFooterProps {
  noMarginTop?: boolean;
}

export function StoreFooter({ noMarginTop = false }: StoreFooterProps) {
  return (
    <footer
      className={`relative overflow-hidden bg-forest-dark text-amber-50 ${
        noMarginTop ? "mt-0 border-t border-amber-200/15" : "mt-20"
      }`}
    >
      <div className="mx-auto grid max-w-7xl gap-9 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.2fr_1fr_1fr] lg:gap-16 lg:py-12">
        <div>
          <Link href="/" aria-label="Mộc Chi Thảo - Trang chủ" className="inline-block rounded-lg">
            <BrandLogo className="size-24" />
          </Link>
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-amber-100">
            Nấm linh chi đỏ nguyên tai, nấm thái lát, trà túi lọc và hộp quà Mộc Chi Thảo.
          </p>
          <ul aria-label="Kênh chính thức" className="mt-4 flex flex-wrap gap-3 text-copper-light">
            {socialChannels.map(({ label, href, icon }) => (
              <li key={label}>
                <a href={href} aria-label={label} title={label} className="flex size-11 items-center justify-center rounded-full border border-copper-light/50 transition-colors hover:border-cream hover:bg-cream hover:text-forest-dark">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current"><path d={icon.path} /></svg>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Liên kết chân trang" className="space-y-3 text-sm">
          <p className="font-serif text-lg font-semibold text-cream">Khám phá</p>
          <ul className="space-y-2.5 text-amber-100">
            {storeNavigation.map(({ href, label }) => (
              <li key={href}><Link href={href} className="inline-block py-0.5 hover:text-white hover:underline">{label}</Link></li>
            ))}
          </ul>
        </nav>

        <div className="space-y-3 text-sm">
          <p className="font-serif text-lg font-semibold text-cream">Sản phẩm &amp; chính sách</p>
          <ul className="space-y-2.5 text-amber-100">
            <li><Link href="/shop?category=MCT-NAM-KHO#catalog-section" className="hover:text-white hover:underline">Nấm khô</Link></li>
            <li><Link href="/shop?category=MCT-TRA-THAO-MOC#catalog-section" className="hover:text-white hover:underline">Trà thảo mộc</Link></li>
            <li><Link href="/shop?category=MCT-QUA-BIEU#catalog-section" className="hover:text-white hover:underline">Quà biếu</Link></li>
          </ul>
          <ul className="space-y-2.5 border-t border-white/15 pt-3 text-amber-100">
            <li><Link href="/chinh-sach/giao-hang" className="hover:underline">Giao hàng</Link></li>
            <li><Link href="/chinh-sach/doi-tra" className="hover:underline">Đổi trả và hoàn tiền</Link></li>
            <li><Link href="/chinh-sach/bao-mat" className="hover:underline">Bảo mật thông tin</Link></li>
            <li><Link href="/chinh-sach/dieu-khoan" className="hover:underline">Điều khoản mua hàng</Link></li>
          </ul>
        </div>

      </div>

      <div className="relative z-10 border-t border-white/15 bg-forest-dark px-4 py-4 text-center text-xs text-amber-100">
        © 2026 Mộc Chi Thảo (mocchithao.com)
      </div>
      <a href={storeChannels.facebook} aria-label="Liên hệ qua trang Facebook Mộc Chi Thảo" className="fixed bottom-4 right-4 z-30 inline-flex min-h-12 items-center gap-2 rounded-full bg-forest-dark px-4 text-sm font-semibold text-cream shadow-lg ring-1 ring-copper-light hover:bg-forest">
        <MessageCircle aria-hidden="true" className="size-5" /> Liên hệ Facebook
      </a>
    </footer>
  );
}
