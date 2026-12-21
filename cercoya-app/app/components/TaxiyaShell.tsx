"use client";

import type { ReactNode } from "react";
import { BottomNav, TopBar } from "./TaxiyaChrome";

type Props = { children: ReactNode; wide?: boolean };

// Shared frame for every inner page: night backdrop, glass top bar, floating bottom tab bar
// and one light content card that slides in on each navigation.
export default function TaxiyaShell({ children, wide = false }: Props) {
  return (
    <main className="relative isolate min-h-screen pb-32 text-[#14151A] lg:pb-12">
      <div aria-hidden="true" className="ty-backdrop" />
      <div aria-hidden="true" className="ty-grid" />
      <TopBar />
      <div className={`ty-page mx-auto mt-4 px-3 sm:mt-8 sm:px-6 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
        <div className="ty-card px-2 py-4 sm:px-5 sm:py-7">
          {children}
        </div>
      </div>
      <BottomNav />
    </main>
  );
}
