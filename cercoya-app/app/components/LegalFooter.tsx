"use client";

import Link from "next/link";
import { useEffect } from "react";
import { legalCopy } from "@/lib/legal-copy";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

export default function LegalFooter() {
  const [language] = useTaxiyaLanguage();
  const t = legalCopy[language].footer;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <footer lang={language} className="border-t border-slate-200 bg-white px-5 py-5 text-sm text-slate-600">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <span>© TAXIYA</span>
        <nav className="flex flex-wrap gap-5" aria-label={t.label}>
          <Link href="/legal/privacy" className="hover:text-taxiya-red">{t.privacy}</Link>
          <Link href="/legal/terms" className="hover:text-taxiya-red">{t.terms}</Link>
          <Link href="/support" className="hover:text-taxiya-red">{t.support}</Link>
        </nav>
      </div>
    </footer>
  );
}
