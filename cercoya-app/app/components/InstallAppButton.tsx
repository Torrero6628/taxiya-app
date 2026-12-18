"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { canUseInstallPrompt, detectInstallPlatform, isInstalledWebApp, type InstallPlatform } from "@/lib/pwa-install";
import { type TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Language = TaxiyaLanguage;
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
  isInstalledWebApp(window.matchMedia("(display-mode: standalone)").matches, (navigator as Navigator & { standalone?: boolean }).standalone);

const getServerStandaloneSnapshot = () => false;

const copy = {
  es: {
    install: "Instalar TAXIYA",
    installed: "TAXIYA instalada",
    iosTitle: "Instalar en iPhone",
    ios: "Abre esta página en Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». Si aparece «Abrir como app web», actívalo y pulsa Añadir.",
    androidTitle: "Instalar en Android",
    android: "Abre esta página en Chrome y pulsa «Instalar aplicación» o «Añadir a pantalla de inicio».",
    desktopTitle: "Instalar en este dispositivo",
    desktop: "Usa el icono de instalación de la barra de direcciones o el menú del navegador.",
    appStore: "iPhone",
    googlePlay: "Android",
    comingSoon: "Probar instalación",
    storeNote: "Instala TAXIYA desde Safari o Chrome; no necesitas App Store ni Google Play.",
    close: "Cerrar",
  },
  en: {
    install: "Install TAXIYA",
    installed: "TAXIYA installed",
    iosTitle: "Install on iPhone",
    ios: "Open this page in Safari, tap Share, then choose “Add to Home Screen”. If “Open as Web App” is offered, turn it on and tap Add.",
    androidTitle: "Install on Android",
    android: "Open this page in Chrome and choose “Install app” or “Add to Home screen”.",
    desktopTitle: "Install on this device",
    desktop: "Use the install icon in the address bar or your browser menu.",
    appStore: "iPhone",
    googlePlay: "Android",
    comingSoon: "Try installing",
    storeNote: "Install TAXIYA from Safari or Chrome; no App Store or Google Play account is needed.",
    close: "Close",
  },
  ru: {
    install: "Установить TAXIYA",
    installed: "TAXIYA установлено",
    iosTitle: "Установка на iPhone",
    ios: "Открой эту страницу в Safari, нажми «Поделиться», затем «На экран Домой». Если есть пункт «Открыть как веб-приложение», включи его и нажми «Добавить».",
    androidTitle: "Установка на Android",
    android: "Открой эту страницу в Chrome и выбери «Установить приложение» или «Добавить на главный экран».",
    desktopTitle: "Установка на компьютер",
    desktop: "Используй значок установки в адресной строке или меню браузера.",
    appStore: "iPhone",
    googlePlay: "Android",
    comingSoon: "Попробовать установить",
    storeNote: "Установи TAXIYA через Safari или Chrome — App Store и Google Play пока не нужны.",
    close: "Закрыть",
  },
  fr: {
    install: "Installer TAXIYA",
    installed: "TAXIYA installée",
    iosTitle: "Installer sur iPhone",
    ios: "Ouvrez cette page dans Safari, appuyez sur Partager puis sur « Sur l’écran d’accueil ». Si l’option « Ouvrir comme app web » est proposée, activez-la et appuyez sur Ajouter.",
    androidTitle: "Installer sur Android",
    android: "Ouvrez cette page dans Chrome et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
    desktopTitle: "Installer sur cet appareil",
    desktop: "Utilisez l’icône d’installation dans la barre d’adresse ou le menu du navigateur.",
    appStore: "iPhone",
    googlePlay: "Android",
    comingSoon: "Essayer l’installation",
    storeNote: "Installez TAXIYA depuis Safari ou Chrome ; App Store et Google Play ne sont pas nécessaires.",
    close: "Fermer",
  }, de: {"install":"TAXIYA installieren","installed":"TAXIYA installiert","iosTitle":"Auf dem iPhone installieren","ios":"Öffne diese Seite in Safari, tippe auf Teilen und wähle „Zum Home-Bildschirm“. Wenn „Als Web-App öffnen“ angeboten wird, aktiviere es und tippe auf Hinzufügen.","androidTitle":"Auf Android installieren","android":"Öffne diese Seite in Chrome und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.","desktopTitle":"Auf diesem Gerät installieren","desktop":"Nutze das Installationssymbol in der Adressleiste oder im Browsermenü.","appStore":"iPhone","googlePlay":"Android","comingSoon":"Installation versuchen","storeNote":"Installiere TAXIYA über Safari oder Chrome; ein App-Store- oder Google-Play-Konto ist nicht nötig.","close":"Schließen"}, it: {"install":"Installa TAXIYA","installed":"TAXIYA installata","iosTitle":"Installa su iPhone","ios":"Apri questa pagina in Safari, tocca Condividi e scegli «Aggiungi alla schermata Home». Se viene proposto «Apri come app web», attivalo e tocca Aggiungi.","androidTitle":"Installa su Android","android":"Apri questa pagina in Chrome e scegli «Installa app» o «Aggiungi a schermata Home».","desktopTitle":"Installa su questo dispositivo","desktop":"Usa l'icona di installazione nella barra degli indirizzi o nel menu del browser.","appStore":"iPhone","googlePlay":"Android","comingSoon":"Prova a installare","storeNote":"Installa TAXIYA da Safari o Chrome; non serve un account App Store o Google Play.","close":"Chiudi"}, zh: {"install":"安装 TAXIYA","installed":"TAXIYA 已安装","iosTitle":"在 iPhone 上安装","ios":"用 Safari 打开此页面，点击“分享”，选择“添加到主屏幕”。如果出现“作为网页 App 打开”，请打开它并点击“添加”。","androidTitle":"在 Android 上安装","android":"用 Chrome 打开此页面，选择“安装应用”或“添加到主屏幕”。","desktopTitle":"在此设备上安装","desktop":"使用地址栏或浏览器菜单中的安装图标。","appStore":"iPhone","googlePlay":"Android","comingSoon":"尝试安装","storeNote":"通过 Safari 或 Chrome 安装 TAXIYA，无需 App Store 或 Google Play 账户。","close":"关闭"},
} as const;

export default function InstallAppButton({ language }: { language: Language }) {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpPlatform, setHelpPlatform] = useState<InstallPlatform>("desktop");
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
  async function handleInstall(target?: "ios" | "android") {
    if (installed) return;
    const current = detectInstallPlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
    const platform = target ?? current;
    if (installPrompt && canUseInstallPrompt(current, platform, true)) {
      // The captured event can be prompted only once, even after dismissal.
      const prompt = installPrompt;
      setInstallPrompt(null);
      try {
        await prompt.prompt();
        await prompt.userChoice;
        return;
      } catch {
        // Fall back to the browser-specific instructions if prompting fails.
      }
    }
    setHelpPlatform(platform);
    setHelpOpen(true);
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <div className="relative">
        <button
          type="button"
          onClick={() => void handleInstall()}
          aria-expanded={helpOpen}
          aria-controls="taxiya-install-help"
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-[#AA151B] bg-[#AA151B] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#870F16] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AA151B]"
        >
          <span aria-hidden="true">↓</span>
          {installed ? t.installed : t.install}
        </button>
        {helpOpen && !installed && (
          <div id="taxiya-install-help" role="status" className="absolute right-0 z-50 mt-3 w-[min(88vw,22rem)] rounded-2xl border-2 border-[#F1BF00] bg-white p-4 text-left text-[#28191A] shadow-xl">
            <p className="font-extrabold text-[#AA151B]">
              {helpPlatform === "ios" ? t.iosTitle : helpPlatform === "android" ? t.androidTitle : t.desktopTitle}
            </p>
            <p className="mt-2 text-sm leading-6">
              {helpPlatform === "ios" ? t.ios : helpPlatform === "android" ? t.android : t.desktop}
            </p>
            <button type="button" onClick={() => setHelpOpen(false)} className="mt-3 rounded-lg bg-[#F1BF00] px-3 py-2 text-sm font-bold text-[#AA151B]">
              {t.close}
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1.5" aria-label={t.storeNote}>
        <button type="button" onClick={() => handleInstall("ios")} aria-label={`${t.appStore}: ${t.install}`} className="flex min-h-11 items-center gap-2 rounded-xl border border-[#E8D9D4] bg-white px-2.5 py-1.5 text-left transition hover:border-[#AA151B] hover:bg-[#FFF9F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AA151B]">
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center text-[#28191A]">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <path d="M16.37 12.26c.02 2.2 1.93 2.93 1.95 2.94-.02.05-.3 1.04-1 2.06-.6.88-1.22 1.76-2.2 1.78-.96.02-1.27-.57-2.37-.57s-1.45.55-2.36.59c-.95.04-1.67-.95-2.28-1.82-1.24-1.8-2.19-5.08-.92-7.3.63-1.1 1.75-1.8 2.97-1.82.93-.02 1.8.63 2.37.63.57 0 1.64-.78 2.77-.67.47.02 1.8.19 2.66 1.43-.07.04-1.59.93-1.59 2.75ZM14.55 5.94c.5-.6.84-1.44.75-2.27-.73.03-1.62.49-2.14 1.09-.47.54-.88 1.39-.77 2.2.81.06 1.66-.41 2.16-1.02Z" />
            </svg>
          </span>
          <span className="text-[11px] font-extrabold leading-tight text-[#28191A]">{t.appStore}<span className="block text-[9px] font-semibold text-[#AA151B]">{t.comingSoon}</span></span>
        </button>
        <button type="button" onClick={() => handleInstall("android")} aria-label={`${t.googlePlay}: ${t.install}`} className="flex min-h-11 items-center gap-2 rounded-xl border border-[#E8D9D4] bg-white px-2.5 py-1.5 text-left transition hover:border-[#AA151B] hover:bg-[#FFF9F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AA151B]">
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center">
            <svg viewBox="0 0 24 24" className="h-5 w-5">
              <path d="M4 3.5v17l9-8.5z" fill="#34A853" />
              <path d="m4 3.5 11.5 6.8-2.5 1.7z" fill="#4285F4" />
              <path d="m13 12 2.5 1.7L4 20.5z" fill="#FBBC04" />
              <path d="m15.5 10.3 4.1 2.4c.8.5.8 1.6 0 2.1l-4.1 2.4L13 12z" fill="#EA4335" />
            </svg>
          </span>
          <span className="text-[11px] font-extrabold leading-tight text-[#28191A]">{t.googlePlay}<span className="block text-[9px] font-semibold text-[#AA151B]">{t.comingSoon}</span></span>
        </button>
      </div>
      <p className="basis-full text-center text-[10px] font-semibold leading-4 text-[#625B5B]">{t.storeNote}</p>
    </div>
  );
}
