import type { Metadata } from "next";
import Link from "next/link";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";

export const metadata: Metadata = { title: "Giới thiệu | Mộc Chi Thảo" };

export default function AboutPage() {
  return (
    <StoreInfoPage title="Giới thiệu Mộc Chi Thảo">
      <p>Mộc Chi Thảo bắt đầu từ một ý tưởng đơn giản: giúp người mua dễ chọn nấm linh chi đỏ theo cách họ muốn sử dụng. Nấm nguyên tai và thái lát dành cho người thích tự chuẩn bị, còn trà túi lọc là lựa chọn gọn hơn khi pha tại nhà hoặc nơi làm việc.</p>
      <img src="/images/hero-linh-chi-sp1.webp" alt="Nấm linh chi đỏ và trà Mộc Chi Thảo trên bàn gỗ" width={2172} height={724}
        className="w-full rounded-2xl" />
      <h2 className="font-serif text-2xl font-semibold normal-case">Chọn cho mình hoặc làm quà</h2>
      <p>Danh mục gồm nấm linh chi đỏ nguyên tai, nấm thái lát, trà túi lọc và hộp quà sức khỏe. Trên mỗi trang sản phẩm, bạn có thể xem ảnh, quy cách và thông tin bảo quản trước khi chọn.</p>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/shop" className="inline-block font-semibold text-mushroom underline underline-offset-4">Khám phá cửa hàng</Link>
        <Link href="/lien-he" className="inline-block font-semibold text-mushroom underline underline-offset-4">Liên hệ Mộc Chi Thảo</Link>
      </div>
    </StoreInfoPage>
  );
}
