"use client";

import { useCallback, useSyncExternalStore } from "react";

import { isTaxiyaLanguage, languageOfPhone, type TaxiyaLanguage } from "./languages";

export { TAXIYA_LANGUAGES, TAXIYA_LOCALES, isTaxiyaLanguage, pick, type TaxiyaLanguage } from "./languages";

const STORAGE_KEY = "taxiya_language";
const EVENT_NAME = "taxiya-language-change";

function readLanguage(): TaxiyaLanguage {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (isTaxiyaLanguage(saved)) return saved;
  return languageOfPhone(window.navigator.languages?.length ? window.navigator.languages : [window.navigator.language]);
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(EVENT_NAME, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(EVENT_NAME, onStoreChange);
  };
}

function getServerLanguage(): TaxiyaLanguage {
  return "es";
}

export function useTaxiyaLanguage() {
  const language = useSyncExternalStore(subscribe, readLanguage, getServerLanguage);
  const setLanguage = useCallback((nextLanguage: TaxiyaLanguage) => {
    window.localStorage.setItem(STORAGE_KEY, nextLanguage);
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  }, []);

  return [language, setLanguage] as const;
}
