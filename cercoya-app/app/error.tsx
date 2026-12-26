"use client";

import { pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

// Shown when a page breaks. It says what went wrong in small print, so a phone screenshot tells us the cause.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [language] = useTaxiyaLanguage();
  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ maxWidth: 420 }}>
        <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>TAXIYA</h1>
        <p style={{ margin: "0 0 16px" }}>{pick(language, { es: "Algo ha fallado. Vuelve a intentarlo.", en: "Something went wrong. Please try again.", ru: "Что-то сломалось. Попробуй ещё раз.", fr: "Une erreur est survenue. Réessayez.", de: "Etwas ist schiefgelaufen. Bitte versuche es erneut.", it: "Qualcosa è andato storto. Riprova.", zh: "出了点问题，请重试。", nl: "Er ging iets mis. Probeer het opnieuw.", no: "Noe gikk galt. Prøv igjen." })}</p>
        <button onClick={() => reset()} style={{ background: "#E2001A", color: "#fff", border: 0, borderRadius: 12, padding: "12px 20px", fontSize: 16, fontWeight: 700 }}>{pick(language, { es: "Reintentar", en: "Try again", ru: "Попробовать снова", fr: "Réessayer", de: "Erneut versuchen", it: "Riprova", zh: "重试", nl: "Opnieuw proberen", no: "Prøv igjen" })}</button>
        <p style={{ marginTop: 20, fontSize: 12, color: "#555", wordBreak: "break-word" }}>{error?.message || "error"}{error?.digest ? " · " + error.digest : ""}</p>
      </div>
    </main>
  );
}
