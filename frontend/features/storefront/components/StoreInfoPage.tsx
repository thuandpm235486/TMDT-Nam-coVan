import type { ReactNode } from "react";
import { StoreFooter } from "./StoreFooter";
import { StoreHeader } from "./StoreHeader";

export function StoreInfoPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-cream text-forest-dark">
      <StoreHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-20">
        <h1 className="font-serif text-4xl font-semibold leading-tight sm:text-5xl">{title}</h1>
        <div className="mt-7 space-y-5 text-base leading-relaxed">{children}</div>
      </main>
      <StoreFooter noMarginTop />
    </div>
  );
}
