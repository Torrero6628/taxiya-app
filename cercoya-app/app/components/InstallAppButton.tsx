"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type Language = "es" | "en" | "ru" | "fr";
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const subscribeToStandaloneMode = (callback: () => void) => {
  const mediaQuery = window.matchMedia("(display-mode: standalone)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
};

const getStandaloneSnapshot = () =>
  window.matchMedia("(display-mode: standalone)").matches;

const getServerStandaloneSnapshot = () => false;

const copy = {
  es: {
    install: "Instalar TAXIYA-APP",
    installed: "TAXIYA instalada",
    iosTitle: "Instalar en iPhone",
    ios: "Pulsa Compartir en Safari y elige «Añadir a pantalla de inicio».",
    androidTitle: "Instalar en Android",
    android: "Abre el menú de Chrome y pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».",
    desktopTitle: "Instalar en este dispositivo",
    desktop: "Usa el icono de instalación de la barra de direcciones o el menú del navegador.",
    close: "Cerrar",
  },
  en: {
    install: "Install TAXIYA-APP",
    installed: "TAXIYA installed",
    iosTitle: "Install on iPhone",
    ios: "Tap Share in Safari, then choose “Add to Home Screen”.",
    androidTitle: "Install on Android",
    android: "Open the Chrome menu and choose “Install app” or “Add to Home screen”.",
    desktopTitle: "Install on this device",
    desktop: "Use the install icon in the address bar or your browser menu.",
    close: "Close",
  },
  ru: {
    install: "Установить TAXIYA-APP",
    installed: "TAXIYA установлено",
    iosTitle: "Установка на iPhone",
    ios: "Нажми «Поделиться» в Safari, затем выбери «На экран Домой».",
    androidTitle: "Установка на Android",
    android: "Открой меню Chrome и выбери «Установить приложение» или «Добавить на главный экран».",
    desktopTitle: "Установка на компьютер",
    desktop: "Используй значок установки в адресной строке или меню браузера.",
    close: "Закрыть",
  },
  fr: {
    install: "Installer TAXIYA-APP",
    installed: "TAXIYA installée",
    iosTitle: "Installer sur iPhone",
    ios: "Dans Safari, appuyez sur Partager puis sur « Sur l’écran d’accueil ».",
    androidTitle: "Installer sur Android",
    android: "Ouvrez le menu Chrome et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
    desktopTitle: "Installer sur cet appareil",
    desktop: "Utilisez l’icône d’installation dans la barre d’adresse ou le menu du navigateur.",
    close: "Fermer",
  },
} as const;

export default function InstallAppButton({ language }: { language: Language }) {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [installedByEvent, setInstalledByEvent] = useState(false);
  const isStandalone = useSyncExternalStore(
    subscribeToStandaloneMode,
    getStandaloneSnapshot,
    getServerStandaloneSnapshot,
  );
  const installed = isStandalone || installedByEvent;

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalledByEvent(true);
      setInstallPrompt(null);
      setHelpOpen(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const t = copy[language];
  const isIOS = typeof navigator !== "undefined" &&
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !("MSStream" in window);

  async function handleInstall() {
    if (installed) return;
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallPrompt(null);
      return;
    }
    setHelpOpen((open) => !open);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleInstall}
        aria-expanded={helpOpen}
        aria-controls="taxiya-install-help"
        className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#AA151B] bg-[#AA151B] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#870F16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AA151B]"
      >
        <span aria-hidden="true">↓</span>
        {installed ? t.installed : t.install}
      </button>
      {helpOpen && !installed && (
        <div id="taxiya-install-help" role="status" className="absolute right-0 z-50 mt-3 w-[min(88vw,22rem)] rounded-2xl border-2 border-[#F1BF00] bg-white p-4 text-left text-[#28191A] shadow-xl">
          <p className="font-extrabold text-[#AA151B]">
            {isIOS ? t.iosTitle : /android/i.test(navigator.userAgent) ? t.androidTitle : t.desktopTitle}
          </p>
          <p className="mt-2 text-sm leading-6">
            {isIOS ? t.ios : /android/i.test(navigator.userAgent) ? t.android : t.desktop}
          </p>
          <button type="button" onClick={() => setHelpOpen(false)} className="mt-3 rounded-lg bg-[#F1BF00] px-3 py-2 text-sm font-bold text-[#AA151B]">
            {t.close}
          </button>
        </div>
      )}
    </div>
  );
}
