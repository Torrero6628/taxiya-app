// The languages of TAXIYA. Shared by browser pages and server code (push notifications).
export const TAXIYA_LANGUAGES = ["es", "en", "ru", "fr", "de", "it", "zh"] as const;
export type TaxiyaLanguage = (typeof TAXIYA_LANGUAGES)[number];

/** Locale used for dates and money in each language. */
export const TAXIYA_LOCALES: Record<TaxiyaLanguage, string> = { es: "es-ES", en: "en-GB", ru: "ru-RU", fr: "fr-FR", de: "de-DE", it: "it-IT", zh: "zh-CN" };

export function isTaxiyaLanguage(value: unknown): value is TaxiyaLanguage {
  return typeof value === "string" && (TAXIYA_LANGUAGES as readonly string[]).includes(value);
}

/** Pick a short text in the current language. */
export function pick(language: TaxiyaLanguage, texts: Record<TaxiyaLanguage, string>) {
  return texts[language] ?? texts.en;
}
