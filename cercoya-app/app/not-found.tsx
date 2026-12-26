"use client";

import Link from "next/link";
import TaxiyaShell from "./components/TaxiyaShell";
import { pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

export default function NotFound() {
  const [language] = useTaxiyaLanguage();
  return (
    <TaxiyaShell>
      <section className="p-5 text-center">
        <p className="text-5xl" aria-hidden="true">🚕</p>
        <h1 className="mt-4 text-3xl font-black">{pick(language, { es: "Esta página no existe", en: "This page does not exist", ru: "Такой страницы нет", fr: "Cette page n’existe pas", de: "Diese Seite gibt es nicht", it: "Questa pagina non esiste", zh: "页面不存在", nl: "Deze pagina bestaat niet", no: "Denne siden finnes ikke" })}</h1>
        <Link href="/" className="ty-btn ty-btn-primary mt-6 text-[17px]">{pick(language, { es: "Ir al inicio", en: "Go to the home page", ru: "На главную", fr: "Aller à l’accueil", de: "Zur Startseite", it: "Vai alla home", zh: "返回首页", nl: "Naar de startpagina", no: "Gå til forsiden" })}</Link>
      </section>
    </TaxiyaShell>
  );
}
