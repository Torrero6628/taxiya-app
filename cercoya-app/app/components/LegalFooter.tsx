"use client";

import Link from "next/link";
import { useEffect } from "react";
import { legalCopy } from "@/lib/legal-copy";
import { SOCIAL_COLORS, SOCIAL_ICON_PATHS, SOCIAL_LINKS } from "@/lib/social";
import { pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

export default function LegalFooter() {
  const [language] = useTaxiyaLanguage();
  const t = legalCopy[language].footer;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <footer lang={language} className="relative z-10 border-t border-slate-200 bg-white px-5 pb-32 pt-5 lg:pb-5 text-sm text-slate-600">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <span>© 2026 TAXIYA. {pick(language, {
          es: "Todos los derechos reservados. Prohibida la copia o reproducción total o parcial.",
          en: "All rights reserved. Copying or reproduction, in whole or in part, is prohibited.",
          ru: "Все права защищены. Копирование и воспроизведение полностью или частично запрещено.",
          fr: "Tous droits réservés. Toute copie ou reproduction, totale ou partielle, est interdite.",
          de: "Alle Rechte vorbehalten. Vervielfältigung, auch auszugsweise, ist untersagt.",
          it: "Tutti i diritti riservati. È vietata la copia o riproduzione, totale o parziale.",
          zh: "版权所有。禁止全部或部分复制或转载。", nl: "Alle rechten voorbehouden. Geheel of gedeeltelijk kopiëren of verveelvoudigen is verboden.", no: "Alle rettigheter forbeholdt. Hel eller delvis kopiering eller gjengivelse er forbudt.",
        })}</span>
        <nav className="flex flex-wrap gap-5" aria-label={t.label}>
          <Link href="/legal/privacy" className="hover:text-taxiya-red">{t.privacy}</Link>
          <Link href="/legal/terms" className="hover:text-taxiya-red">{t.terms}</Link>
          <Link href="/support" className="hover:text-taxiya-red">{t.support}</Link>
        </nav>
        {SOCIAL_LINKS.some((s) => s.href) && (
          <nav className="flex flex-wrap items-start gap-4" aria-label="TAXIYA social">
            {SOCIAL_LINKS.filter((s) => s.href).map((s) => (
              <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}
                className="flex min-w-14 flex-col items-center gap-1 text-xs font-bold text-slate-700 transition hover:scale-105">
                <span className="flex h-12 w-12 items-center justify-center rounded-full text-white shadow-sm" style={{ background: SOCIAL_COLORS[s.id] }}>
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d={SOCIAL_ICON_PATHS[s.id]} /></svg>
                </span>
                {s.label}
              </a>
            ))}
          </nav>
        )}
      </div>
    </footer>
  );
}
