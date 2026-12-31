import type { Metadata } from "next";
import { ContactForm } from "@/features/storefront/components/ContactForm";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";

export const metadata: Metadata = { title: "Liên hệ | Mộc Chi Thảo" };

export default function ContactPage() {
  return (
    <StoreInfoPage title="Liên hệ">
      <p>Gửi lời nhắn nếu bạn có câu hỏi về sản phẩm, quy cách hoặc đặt hàng.</p>
      <ContactForm />
      <section aria-labelledby="contact-location-title" className="space-y-3 pt-4">
        <h2 id="contact-location-title" className="font-serif text-2xl font-semibold normal-case">Long Xuyên, An Giang</h2>
        <p className="text-sm text-stone-700">SĐT/Zalo mẫu: 0123456789 · Email mẫu: lienhe@mocchithao.example</p>
        <iframe
          title="Bản đồ khu vực Long Xuyên, An Giang"
          src="https://maps.google.com/maps?q=Long%20Xuy%C3%AAn%2C%20An%20Giang&output=embed"
          loading="lazy"
          className="h-64 w-full rounded-xl border border-copper/25 bg-cream-deep sm:h-80"
        />
        <a href="https://www.google.com/maps/search/?api=1&query=Long+Xuyen%2C+An+Giang" className="inline-block font-semibold text-mushroom underline underline-offset-4">Mở Long Xuyên trong Google Maps</a>
      </section>
    </StoreInfoPage>
  );
}
