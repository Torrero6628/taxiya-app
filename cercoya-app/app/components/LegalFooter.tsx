"use client";

import Link from "next/link";
import { useEffect } from "react";
import { legalCopy } from "@/lib/legal-copy";
import { pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

export default function LegalFooter() {
  const [language] = useTaxiyaLanguage();
  const t = legalCopy[language].footer;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <footer lang={language} className="border-t border-white/10 bg-[#0B0C10] px-5 pb-28 pt-6 text-sm text-white/55 lg:pb-6">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <span>© 2026 TAXIYA. {pick(language, {
          es: "Todos los derechos reservados. Prohibida la copia o reproducción total o parcial.",
          en: "All rights reserved. Copying or reproduction, in whole or in part, is prohibited.",
          ru: "Все права защищены. Копирование и воспроизведение полностью или частично запрещено.",
          fr: "Tous droits réservés. Toute copie ou reproduction, totale ou partielle, est interdite.",
          de: "Alle Rechte vorbehalten. Vervielfältigung, auch auszugsweise, ist untersagt.",
          it: "Tutti i diritti riservati. È vietata la copia o riproduzione, totale o parziale.",
          zh: "版权所有。禁止全部或部分复制或转载。",
        })}</span>
        <nav className="flex flex-wrap gap-5" aria-label={t.label}>
          <Link href="/legal/privacy" className="hover:text-[#FFCC00]">{t.privacy}</Link>
          <Link href="/legal/terms" className="hover:text-[#FFCC00]">{t.terms}</Link>
          <Link href="/support" className="hover:text-[#FFCC00]">{t.support}</Link>
        </nav>
      </div>
    </footer>
  );
}
