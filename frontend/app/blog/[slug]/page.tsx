import Link from "next/link";
import { notFound } from "next/navigation";
import { articles } from "@/features/storefront/articles";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = articles.find((item) => item.slug === slug);
  if (!article) notFound();
  return <StoreInfoPage title={article.title}>
    <img src={article.image} alt="" className="aspect-[16/9] w-full rounded-xl object-cover" />
    <p>{article.intro}</p>
    <h2 className="font-serif text-2xl font-semibold normal-case">Cách lựa chọn và sử dụng</h2>
    <p>{article.body}</p>
    <Link href={article.product} className="font-semibold text-mushroom underline underline-offset-4">Xem sản phẩm liên quan</Link>
  </StoreInfoPage>;
}
