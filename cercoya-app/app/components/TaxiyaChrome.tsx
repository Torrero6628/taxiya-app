"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TAXIYA_LANGUAGES, type TaxiyaLanguage, pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { useTaxiyaRole } from "@/lib/use-taxiya-role";
import { TaxiyaPin } from "./TaxiyaLogo";

const LANG_NAME: Record<TaxiyaLanguage, string> = { es: "Español", en: "English", ru: "Русский", fr: "Français", de: "Deutsch", it: "Italiano", zh: "中文", nl: "Nederlands", no: "Norsk" };

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="tyMarkBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD84D" /><stop offset="1" stopColor="#FFC400" /></linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#tyMarkBg)" />
      <path d="M32 11a15 15 0 0 1 15 15c0 9.5-9.6 16.6-15 28C26.6 42.6 17 35.5 17 26a15 15 0 0 1 15-15z" fill="#14151A" />
      <path d="M24 28.5h16l-1.6-4.6a2.6 2.6 0 0 0-2.5-1.8h-7.8a2.6 2.6 0 0 0-2.5 1.8z" fill="#FFCC00" />
      <rect x="22.5" y="28" width="19" height="5.5" rx="2" fill="#FFCC00" />
      <rect x="30.6" y="22" width="2.8" height="11.5" fill="#E2001A" />
      <rect x="29" y="17.5" width="6" height="3" rx="1" fill="#FFCC00" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={"font-black italic tracking-[-0.03em] text-[#E2001A] [text-shadow:0_2px_0_rgba(0,0,0,0.12)] " + className}>TAXIYA</span>;
}

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const [language, setLanguage] = useTaxiyaLanguage();
  return (
    <label className="relative flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-white pl-3 pr-7 text-[#E2001A] shadow-sm focus-within:ring-4 focus-within:ring-[#FFCC00]">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>
      <span className="sr-only">Language / Idioma / Язык</span>
      <span aria-hidden="true" className="text-[14px] font-extrabold">{compact ? language.toUpperCase() : LANG_NAME[language]}</span>
      <svg className="absolute right-2.5" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      {/* The invisible list covers the whole button: a click on the globe or the arrow must open it too. */}
      <select value={language} onChange={(e) => setLanguage(e.target.value as TaxiyaLanguage)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 [&>option]:text-black">
        {TAXIYA_LANGUAGES.map((code) => <option key={code} value={code}>{LANG_NAME[code]}</option>)}
      </select>
    </label>
  );
}

// Drivers and passengers each get their own look and menu. A guest who opens the driver area sees the driver look.
function useDriverLook() {
  const pathname = usePathname() || "/";
  const role = useTaxiyaRole();
  return role === "driver" || (role === "guest" && pathname.startsWith("/driver"));
}

function useNav(): [string, string, ReactNode][] {
  const [language] = useTaxiyaLanguage();
  const role = useTaxiyaRole();
  const L = (v: Record<TaxiyaLanguage, string>) => pick(language, v);
  const items: [string, string, ReactNode][] = [
    ["/", L({ es: "Pedir", en: "Ride", ru: "Заказ", fr: "Course", de: "Fahrt", it: "Corsa", zh: "叫车", nl: "Rit", no: "Bestill" }), <svg key="h" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.6" /></svg>],
    ["/trips", L({ es: "Viajes", en: "Trips", ru: "Поездки", fr: "Trajets", de: "Fahrten", it: "Viaggi", zh: "行程", nl: "Ritten", no: "Turer" }), <svg key="t" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>],
    ["/driver", L({ es: "Conductor", en: "Driver", ru: "Водитель", fr: "Chauffeur", de: "Fahrer", it: "Autista", zh: "司机", nl: "Chauffeur", no: "Sjåfør" }), <svg key="d" width="26" height="24" viewBox="0 0 26 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" aria-hidden="true"><path d="M4 13l2.4-5.2A2.5 2.5 0 0 1 8.7 6.3h8.6a2.5 2.5 0 0 1 2.3 1.5L22 13" /><rect x="2.5" y="12.5" width="21" height="5.5" rx="2" /><circle cx="7.5" cy="18.5" r="1.8" fill="currentColor" /><circle cx="18.5" cy="18.5" r="1.8" fill="currentColor" /></svg>],
    ["/account", L({ es: "Perfil", en: "Profile", ru: "Профиль", fr: "Profil", de: "Profil", it: "Profilo", zh: "我的", nl: "Profiel", no: "Profil" }), <svg key="p" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.3-4.2 4.4-6.4 8-6.4s6.7 2.2 8 6.4" /></svg>],
  ];
  if (role === "passenger") return items.filter(([href]) => href !== "/driver");
  if (role === "driver") {
    const icon = (key: string, path: ReactNode) => <svg key={key} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{path}</svg>;
    return [
      ["/driver", L({ es: "Trabajo", en: "Work", ru: "Работа", fr: "Travail", de: "Arbeit", it: "Lavoro", zh: "接单", nl: "Werk", no: "Jobb" }), items[2][2]],
      ["/driver/documents", L({ es: "Documentos", en: "Documents", ru: "Документы", fr: "Documents", de: "Dokumente", it: "Documenti", zh: "证件", nl: "Documenten", no: "Dokumenter" }), icon("dd", <><path d="M6 3h8l4 4v14H6z" /><path d="M9 12h6M9 16h6" /></>)],
      ["/driver/payments", L({ es: "Saldo", en: "Balance", ru: "Баланс", fr: "Solde", de: "Guthaben", it: "Saldo", zh: "余额", nl: "Saldo", no: "Saldo" }), icon("dp", <><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18M15.5 15h2" /></>)],
      ["/driver/earnings", L({ es: "Ingresos", en: "Earnings", ru: "Доход", fr: "Gains", de: "Umsatz", it: "Guadagni", zh: "收入", nl: "Inkomsten", no: "Inntekter" }), icon("de", <path d="M5 20V11M12 20V4M19 20v-6" />)],
      items[3],
    ];
  }
  return items;
}

function isActive(pathname: string, href: string) {
  return href === "/" || (href === "/driver" && /^\/driver\/(documents|payments|earnings)/.test(pathname)) ? pathname === href : pathname === href || pathname.startsWith(href + "/");
}

export function TopBar({ transparent = false }: { transparent?: boolean }) {
  const pathname = usePathname() || "/";
  const items = useNav();
  const driver = useDriverLook();
  const role = useTaxiyaRole();
  const [language] = useTaxiyaLanguage();
  return (
    <header className={"sticky top-0 z-[1000] pt-[env(safe-area-inset-top)] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.35)] " + (driver ? "bg-[#14151A]" : transparent ? "" : "bg-[#FFCC00]")}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href={role === "driver" ? "/driver" : "/"} className="flex min-w-0 items-center gap-2.5" aria-label="TAXIYA">
          <TaxiyaPin size={40} />
          <span className="min-w-0"><Wordmark className={driver ? "block text-[24px] leading-none !text-[#FFCC00]" : "text-[28px] leading-none"} />{driver && <span className="mt-1 block text-[11px] font-extrabold uppercase leading-none tracking-[0.14em] text-white">{pick(language, { es: "Conductor", en: "Driver", ru: "Водитель", fr: "Chauffeur", de: "Fahrer", it: "Autista", zh: "司机", nl: "Chauffeur", no: "Sjåfør" })}</span>}</span>
        </Link>
        <nav className="hidden items-center gap-1 rounded-full bg-white/90 p-1 lg:flex">
          {items.map(([href, label]) => (
            <Link key={href} href={href} className={`rounded-full px-4 py-2 text-sm font-bold ${isActive(pathname, href) ? "bg-[#E2001A] text-white" : "text-[#1d1d1d] hover:bg-white"}`}>{label}</Link>
          ))}
        </nav>
        <LanguagePicker compact />
      </div>
      <div className="ty-stripe" aria-hidden="true" />
    </header>
  );
}

const noSubscription = () => () => {};

export function BottomNav() {
  const pathname = usePathname() || "/";
  const items = useNav();
  const driver = useDriverLook();
  const onClient = useSyncExternalStore(noSubscription, () => true, () => false);
  if (!onClient) return null;
  // Placed directly in the page body: above the footer, which itself lies above the fixed map or photo.
  return createPortal(
    <nav aria-label="TAXIYA" className="ty-app fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-[1000] lg:hidden">
      <div className={"mx-auto grid max-w-md rounded-[26px] p-1.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] " + (driver ? "bg-[#14151A] " : "ty-glass ") + (items.length === 5 ? "grid-cols-5" : items.length === 3 ? "grid-cols-3" : "grid-cols-4")}>
        {items.map(([href, label, icon]) => {
          const active = isActive(pathname, href);
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`relative flex flex-col items-center gap-0.5 rounded-[20px] py-2 ${items.length === 5 ? "text-[10px] tracking-[-0.045em]" : "text-[11px]"} font-bold ${active ? "bg-[#E2001A] text-white shadow-[0_8px_20px_-8px_rgba(226,0,26,0.8)]" : driver ? "text-[#D5D7DD]" : "text-[#444]"}`}>
              {icon}
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>,
    document.body,
  );
}
