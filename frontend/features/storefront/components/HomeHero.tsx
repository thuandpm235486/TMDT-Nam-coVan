import { ArrowRight } from "lucide-react";
import { storeChannels } from "../channels";

export function HomeHero() {
  return (
    <section
      aria-labelledby="home-hero-title"
      className="relative isolate flex min-h-svh flex-col overflow-hidden bg-forest-dark text-cream"
    >
      <div className="relative z-10 mx-auto flex w-full max-w-7xl px-4 pb-8 pt-32 sm:px-6 sm:pt-36 lg:flex-1 lg:items-center lg:pb-20">
        <div className="max-w-xl lg:w-[44%]">
          <h1
            id="home-hero-title"
            className="font-serif text-[clamp(2.25rem,4.2vw,4.25rem)] font-semibold leading-[1.12] text-copper-light"
          >
            Mộc Chi Thảo
          </h1>
          <p className="mt-4 max-w-md text-xl font-semibold leading-snug sm:text-2xl">
            Tinh Hoa Nấm Việt – Sức Khỏe Vững Bền
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
            <a
              href="#home-categories"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-copper-light px-5 py-2.5 text-sm font-bold text-forest-dark transition-colors hover:bg-cream"
            >
              Xem sản phẩm <ArrowRight aria-hidden="true" className="size-4" />
            </a>
            <a href={storeChannels.shopee} className="inline-flex min-h-11 items-center rounded-full border border-copper-light px-4 py-2.5 text-sm font-bold text-copper-light transition-colors hover:bg-copper-light hover:text-forest-dark">
              Mua trên Shopee
            </a>
          </div>
        </div>
      </div>
      <div className="relative aspect-[3/2] flex-1 sm:aspect-[2/1] lg:absolute lg:inset-0 lg:aspect-auto">
        <img
          src="/images/hero-linh-chi-sp1.webp"
          alt="Nấm linh chi đỏ, ấm trà, hộp và lọ mang nhãn Mộc Chi Thảo trên bàn gỗ tại trại trồng"
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover object-right"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-forest-dark via-transparent to-transparent lg:bg-[linear-gradient(90deg,theme(colors.forest.dark)_0%,rgb(16_41_43/0.88)_24%,transparent_59%),linear-gradient(180deg,rgb(16_41_43/0.68),transparent_27%)]"
        />
      </div>
    </section>
  );
}
