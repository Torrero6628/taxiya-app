"use client";

import Link from "next/link";
import { legalCopy, type LegalKind, type LegalPublication } from "@/lib/legal-copy";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

export default function LegalDocumentPage({ kind, publication }: { kind: LegalKind; publication: LegalPublication | null }) {
  const [language] = useTaxiyaLanguage();
  const t = legalCopy[language];
  const document = t[kind];

  return (
    <main lang={language} className="mx-auto w-full max-w-3xl flex-1 px-5 py-12">
      <Link href="/" className="text-sm font-semibold text-taxiya-red">← TAXIYA</Link>
      <h1 className="mt-6 text-3xl font-bold">{document.title}</h1>
      {publication ? (
        <div className="mt-6 space-y-5 text-sm leading-7 text-slate-700">
          <p><strong>{t.version}:</strong> {publication.version}</p>
          <p><strong>{kind === "terms" ? t.termsOperator : t.privacyOperator}:</strong> {publication.entity}, {t.taxId} {publication.nif}, {publication.address}. {t.contact}: {publication.email}.</p>
          <p>{document.intro}</p>
          {document.clauses.map(([heading, paragraph]) => (
            <section key={heading} className="space-y-2">
              <h2 className="text-xl font-semibold text-slate-900">{heading}</h2>
              <p>{paragraph.replace("{email}", publication.email)}</p>
            </section>
          ))}
          <p>{document.outro}</p>
        </div>
      ) : (
        <section className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-slate-800">
          <strong>{t.pendingTitle}</strong>
          <p className="mt-2">{document.pending}</p>
          <p className="mt-2">{t.pendingEnd}</p>
        </section>
      )}
    </main>
  );
}
