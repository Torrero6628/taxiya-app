"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TaxiyaPin } from "./TaxiyaLogo";
import { type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type Props = { children: ReactNode; wide?: boolean };

export default function TaxiyaShell({ children, wide = false }: Props) {
  const [language] = useTaxiyaLanguage();
  const pathname = usePathname() || "/";
  const L = (v: Record<TaxiyaLanguage, string>) => pick(language, v);
  const nav: [string, string, ReactNode][] = [
    ["/", L({ es: "Inicio", en: "Home", ru: "Главная", fr: "Accueil", de: "Start", it: "Home", zh: "首页" }), <svg key="h" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z" /></svg>],
    ["/trips", L({ es: "Mis viajes", en: "My trips", ru: "Поездки", fr: "Mes trajets", de: "Fahrten", it: "Viaggi", zh: "我的行程" }), <svg key="t" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>],
    ["/driver", L({ es: "Conductor", en: "Driver", ru: "Водитель", fr: "Chauffeur", de: "Fahrer", it: "Autista", zh: "司机" }), <svg key="d" width="28" height="26" viewBox="0 0 48 30" fill="currentColor" aria-hidden="true"><path d="M9 12l5-7a4 4 0 0 1 3-1.5h14a4 4 0 0 1 3 1.5l5 7h2a4 4 0 0 1 4 4v6a2 2 0 0 1-2 2h-2a5 5 0 0 1-10 0H17a5 5 0 0 1-10 0H5a2 2 0 0 1-2-2v-6a4 4 0 0 1 4-4zm5 0h20l-4-5H18z" /></svg>],
    ["/account", L({ es: "Perfil", en: "Profile", ru: "Профиль", fr: "Profil", de: "Profil", it: "Profilo", zh: "我的" }), <svg key="p" width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.5" /><path d="M3.5 21c1.4-4.6 4.8-7 8.5-7s7.1 2.4 8.5 7z" /></svg>],
  ];
  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <main className="relative isolate min-h-screen pb-28 text-[#28191A] lg:pb-12">
      <div aria-hidden="true" className="fixed inset-0 -z-20 bg-[url('/hero-benidorm.jpg')] bg-cover bg-center" />
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-[linear-gradient(180deg,rgba(0,0,0,0.1)_0%,rgba(0,0,0,0.3)_50%,rgba(0,0,0,0.6)_100%)]" />

      <header className="sticky top-0 z-[1000] drop-shadow-[0_4px_8px_rgba(0,0,0,0.25)]">
        <div className="bg-[#FFCC00]">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pb-1 pt-3 sm:px-8">
            <Link href="/" className="flex items-center gap-2.5" aria-label="TAXIYA">
              <TaxiyaPin size={42} />
              <span className="flex flex-col leading-none">
                <span className="text-[30px] font-black italic leading-none tracking-tight text-[#E2001A] [text-shadow:0_2px_0_rgba(0,0,0,0.12)]">TAXIYA</span>
                <span className="mt-0.5 text-[12px] font-bold text-[#1d1d1d]">{L({ es: "Tu taxi en España", en: "Your taxi in Spain", ru: "Твоё такси в Испании", fr: "Votre taxi en Espagne", de: "Dein Taxi in Spanien", it: "Il tuo taxi in Spagna", zh: "你在西班牙的出租车" })}</span>
              </span>
            </Link>
            <nav className="hidden items-center gap-1 lg:flex">
              {nav.map(([href, label]) => (
                <Link key={href} href={href} className={`rounded-full px-4 py-2 text-sm font-extrabold ${isActive(href) ? "bg-[#E2001A] text-white" : "text-[#1d1d1d] hover:bg-white/60"}`}>{label}</Link>
              ))}
            </nav>
          </div>
        </div>
        <svg aria-hidden="true" viewBox="0 0 1440 40" preserveAspectRatio="none" className="block h-5 w-full sm:h-7">
          <path d="M0 0H1440V14C1100 44 760 4 420 22 260 31 110 28 0 20Z" fill="#E2001A" />
          <path d="M0 0H1440V6C1100 34 760 -4 420 14 260 23 110 20 0 12Z" fill="#FFCC00" />
        </svg>
      </header>

      <div className={`mx-auto mt-4 px-3 sm:mt-8 sm:px-6 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
        <div className="rounded-[2rem] bg-white/[0.97] px-1.5 py-3 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] backdrop-blur sm:px-4 sm:py-6">
          {children}
        </div>
      </div>

      <nav aria-label="TAXIYA" className="fixed inset-x-0 bottom-0 z-[1000] border-t border-[#eee] bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(0,0,0,0.12)] lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {nav.map(([href, label, icon]) => {
            const active = isActive(href);
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[12px] font-bold ${active ? "text-[#E2001A]" : "text-[#444]"}`}>
                {icon}{label}
                {active && <span className="absolute bottom-1 h-1 w-8 rounded-full bg-[#E2001A]" />}
              </Link>
            );
          })}
        </div>
      </nav>
    </main>
  );
}
