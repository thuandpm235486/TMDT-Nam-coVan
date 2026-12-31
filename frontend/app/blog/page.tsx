import type { Metadata } from "next";
import Link from "next/link";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";
import { articles } from "@/features/storefront/articles";

export const metadata: Metadata = { title: "Blog / Hướng dẫn | Mộc Chi Thảo" };

export default function BlogPage() {
  return (
    <StoreInfoPage title="Blog / Hướng dẫn">
      <div className="grid gap-5 sm:grid-cols-2">
        {articles.map((article) => <Link key={article.slug} href={`/blog/${article.slug}`} className="overflow-hidden rounded-xl border border-copper/25 bg-white">
          <img src={article.image} alt="" className="aspect-[16/9] w-full object-cover" />
          <span className="block p-4 font-serif text-xl font-semibold text-forest-dark">{article.title}</span>
        </Link>)}
      </div>
      <h2 className="font-serif text-2xl font-semibold normal-case">Hướng dẫn sử dụng sản phẩm</h2>
      <p>Với trà túi lọc, hãy xem lượng nước và thời gian hãm ghi trên hộp. Với nấm khô, hãy xem hướng dẫn sơ chế, cách nấu và bảo quản trên bao bì của từng sản phẩm.</p>
      <h2 className="font-serif text-2xl font-semibold normal-case">Nấm nguyên tai và nấm thái lát</h2>
      <p>Kiểm tra và làm sạch nấm theo hướng dẫn trên bao bì trước khi nấu nước. Đậy kín phần chưa sử dụng, bảo quản nơi khô ráo và tránh ánh nắng.</p>
      <div className="flex flex-wrap gap-4"><Link href="/shop/products/nam-linh-chi-do-nguyen-tai" className="font-semibold text-mushroom underline">Nấm nguyên tai</Link><Link href="/shop/products/nam-linh-chi-do-thai-lat" className="font-semibold text-mushroom underline">Nấm thái lát</Link></div>
      <h2 className="font-serif text-2xl font-semibold normal-case">Trà túi lọc</h2>
      <p>Đặt túi trà vào cốc và hãm với nước nóng theo thời gian ghi trên bao bì. Để hộp trà ở nơi khô ráo sau khi mở.</p>
      <Link href="/shop/products/tra-tui-loc-nam-linh-chi-do" className="inline-block font-semibold text-mushroom underline">Xem trà túi lọc</Link>
      <Link href="/shop" className="inline-block font-semibold text-mushroom underline underline-offset-4">Xem danh mục sản phẩm</Link>
    </StoreInfoPage>
  );
}
