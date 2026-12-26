"use client";

import { useState, useSyncExternalStore } from "react";
import { canUseInstallPrompt, detectInstallPlatform, isInstalledWebApp, type InstallPlatform } from "@/lib/pwa-install";
import { type TaxiyaLanguage } from "@/lib/use-taxiya-language";
import { subscribeInstall, takeInstallPrompt, wasInstalled } from "@/lib/install-prompt";

type Language = TaxiyaLanguage;
const subscribeToStandaloneMode = (callback: () => void) => {
  const mediaQuery = window.matchMedia("(display-mode: standalone)");
  mediaQuery.addEventListener("change", callback);
  return () => mediaQuery.removeEventListener("change", callback);
};

const getStandaloneSnapshot = () =>
  isInstalledWebApp(window.matchMedia("(display-mode: standalone)").matches, (navigator as Navigator & { standalone?: boolean }).standalone) || "Capacitor" in window;

const getServerStandaloneSnapshot = () => false;

const copy = {
  es: {
    install: "Instalar TAXIYA",
    installed: "TAXIYA instalada",
    iosTitle: "Instalar en iPhone",
    androidTitle: "Instalar en Android",
    desktopTitle: "Instalar en este dispositivo",
    close: "Cerrar",
  },
  en: {
    install: "Install TAXIYA",
    installed: "TAXIYA installed",
    iosTitle: "Install on iPhone",
    androidTitle: "Install on Android",
    desktopTitle: "Install on this device",
    close: "Close",
  },
  ru: {
    install: "Установить TAXIYA",
    installed: "TAXIYA установлено",
    iosTitle: "Установка на iPhone",
    androidTitle: "Установка на Android",
    desktopTitle: "Установка на компьютер",
    close: "Закрыть",
  },
  fr: {
    install: "Installer TAXIYA",
    installed: "TAXIYA installée",
    iosTitle: "Installer sur iPhone",
    androidTitle: "Installer sur Android",
    desktopTitle: "Installer sur cet appareil",
    close: "Fermer",
  }, de: {"install":"TAXIYA installieren","installed":"TAXIYA installiert","iosTitle":"Auf dem iPhone installieren","androidTitle":"Auf Android installieren","desktopTitle":"Auf diesem Gerät installieren","close":"Schließen"}, it: {"install":"Installa TAXIYA","installed":"TAXIYA installata","iosTitle":"Installa su iPhone","androidTitle":"Installa su Android","desktopTitle":"Installa su questo dispositivo","close":"Chiudi"}, zh: {"install":"安装 TAXIYA","installed":"TAXIYA 已安装","iosTitle":"在 iPhone 上安装","androidTitle":"在 Android 上安装","desktopTitle":"在此设备上安装","close":"关闭"}, nl: {
    install: "TAXIYA installeren",
    installed: "TAXIYA geïnstalleerd",
    iosTitle: "Installeren op iPhone",
    androidTitle: "Installeren op Android",
    desktopTitle: "Installeren op dit apparaat",
    close: "Sluiten",
  }, no: {
    install: "Installer TAXIYA",
    installed: "TAXIYA er installert",
    iosTitle: "Installer på iPhone",
    androidTitle: "Installer på Android",
    desktopTitle: "Installer på denne enheten",
    close: "Lukk",
  },
} as const;

const card: Record<Language, { title: string; text: string; button: string; other: string; steps: { ios: string[]; android: string[]; desktop: string[] } }> = {
  es: { title: "Lleva TAXIYA en tu móvil", text: "Se instala desde esta misma página, en unos segundos y gratis. No necesitas App Store ni Google Play.", button: "Instalar ahora", other: "¿Otro móvil?", steps: { ios: ["Abre taxiya.es en Safari", "Pulsa el botón Compartir", "Elige «Añadir a pantalla de inicio» y pulsa Añadir"], android: ["Abre taxiya.es en Chrome", "Pulsa el menú ⋮ de arriba", "Elige «Instalar aplicación» o «Añadir a pantalla de inicio»"], desktop: ["Abre taxiya.es en Chrome o Edge", "Pulsa el icono de instalar en la barra de direcciones"] } },
  en: { title: "Take TAXIYA on your phone", text: "Install it right from this page, free and in a few seconds. No App Store or Google Play needed.", button: "Install now", other: "Another phone?", steps: { ios: ["Open taxiya.es in Safari", "Tap the Share button", "Choose “Add to Home Screen” and tap Add"], android: ["Open taxiya.es in Chrome", "Tap the ⋮ menu at the top", "Choose “Install app” or “Add to Home screen”"], desktop: ["Open taxiya.es in Chrome or Edge", "Click the install icon in the address bar"] } },
  ru: { title: "TAXIYA в твоём телефоне", text: "Устанавливается прямо с этой страницы, бесплатно и за несколько секунд. App Store и Google Play не нужны.", button: "Установить сейчас", other: "Другой телефон?", steps: { ios: ["Открой taxiya.es в Safari", "Нажми кнопку «Поделиться»", "Выбери «На экран Домой» и нажми «Добавить»"], android: ["Открой taxiya.es в Chrome", "Нажми меню ⋮ вверху", "Выбери «Установить приложение» или «Добавить на главный экран»"], desktop: ["Открой taxiya.es в Chrome или Edge", "Нажми значок установки в адресной строке"] } },
  fr: { title: "TAXIYA sur votre téléphone", text: "Installez-la depuis cette page, gratuitement et en quelques secondes. Sans App Store ni Google Play.", button: "Installer maintenant", other: "Autre téléphone ?", steps: { ios: ["Ouvrez taxiya.es dans Safari", "Appuyez sur le bouton Partager", "Choisissez « Sur l’écran d’accueil » puis Ajouter"], android: ["Ouvrez taxiya.es dans Chrome", "Appuyez sur le menu ⋮ en haut", "Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil »"], desktop: ["Ouvrez taxiya.es dans Chrome ou Edge", "Cliquez sur l’icône d’installation dans la barre d’adresse"] } },
  de: { title: "TAXIYA auf deinem Handy", text: "Direkt von dieser Seite installieren, kostenlos und in wenigen Sekunden. Ohne App Store oder Google Play.", button: "Jetzt installieren", other: "Anderes Handy?", steps: { ios: ["Öffne taxiya.es in Safari", "Tippe auf „Teilen“", "Wähle „Zum Home-Bildschirm“ und tippe auf Hinzufügen"], android: ["Öffne taxiya.es in Chrome", "Tippe oben auf das Menü ⋮", "Wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“"], desktop: ["Öffne taxiya.es in Chrome oder Edge", "Klicke auf das Installationssymbol in der Adressleiste"] } },
  it: { title: "TAXIYA sul tuo telefono", text: "Si installa da questa pagina, gratis e in pochi secondi. Senza App Store né Google Play.", button: "Installa ora", other: "Altro telefono?", steps: { ios: ["Apri taxiya.es in Safari", "Tocca il pulsante Condividi", "Scegli «Aggiungi alla schermata Home» e tocca Aggiungi"], android: ["Apri taxiya.es in Chrome", "Tocca il menu ⋮ in alto", "Scegli «Installa app» o «Aggiungi a schermata Home»"], desktop: ["Apri taxiya.es in Chrome o Edge", "Clicca l’icona di installazione nella barra degli indirizzi"] } },
  zh: { title: "把 TAXIYA 装到手机上", text: "直接从本页面安装，免费，只需几秒钟。无需 App Store 或 Google Play。", button: "立即安装", other: "其他手机？", steps: { ios: ["在 Safari 中打开 taxiya.es", "点击「分享」按钮", "选择「添加到主屏幕」，再点「添加」"], android: ["在 Chrome 中打开 taxiya.es", "点击上方的 ⋮ 菜单", "选择「安装应用」或「添加到主屏幕」"], desktop: ["在 Chrome 或 Edge 中打开 taxiya.es", "点击地址栏中的安装图标"] } }, nl: { title: "Neem TAXIYA mee op je telefoon", text: "Installeer direct vanaf deze pagina, gratis en in een paar seconden. Zonder App Store of Google Play.", button: "Nu installeren", other: "Andere telefoon?", steps: { ios: ["Open taxiya.es in Safari", "Tik op de deelknop", "Kies ‘Zet op beginscherm’ en tik op Voeg toe"], android: ["Open taxiya.es in Chrome", "Tik bovenaan op het menu ⋮", "Kies ‘App installeren’ of ‘Toevoegen aan startscherm’"], desktop: ["Open taxiya.es in Chrome of Edge", "Klik op het installatiepictogram in de adresbalk"] } }, no: { title: "Ha TAXIYA på telefonen", text: "Installer rett fra denne siden, gratis og på noen sekunder. Uten App Store eller Google Play.", button: "Installer nå", other: "Annen telefon?", steps: { ios: ["Åpne taxiya.es i Safari", "Trykk på Del-knappen", "Velg «Legg til på Hjem-skjerm» og trykk Legg til"], android: ["Åpne taxiya.es i Chrome", "Trykk på menyen ⋮ øverst", "Velg «Installer appen» eller «Legg til på startsiden»"], desktop: ["Åpne taxiya.es i Chrome eller Edge", "Klikk på installasjonsikonet i adressefeltet"] } },
};

export default function InstallAppButton({ language }: { language: Language }) {
  const [helpPlatform, setHelpPlatform] = useState<InstallPlatform | null>(null);
  const isStandalone = useSyncExternalStore(subscribeToStandaloneMode, getStandaloneSnapshot, getServerStandaloneSnapshot);
  const justInstalled = useSyncExternalStore(subscribeInstall, wasInstalled, getServerStandaloneSnapshot);
  const t = copy[language];
  const c = card[language];

  async function handleInstall(target?: "ios" | "android") {
    const current = detectInstallPlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
    const platform = target ?? current;
    const prompt = canUseInstallPrompt(current, platform, true) ? takeInstallPrompt() : null;
    if (prompt) {
      try {
        await prompt.prompt();
        await prompt.userChoice;
        return;
      } catch {
        // Fall back to the step-by-step instructions if prompting fails.
      }
    }
    setHelpPlatform(platform);
  }

  // Already opened from the home screen: nothing to offer.
  if (isStandalone) return null;
  if (justInstalled) return <p role="status" className="rounded-[28px] bg-[#E7F7EC] p-5 text-[17px] font-extrabold text-[#0F6B32]">✓ {t.installed}</p>;

  return (
    <section className="rounded-[28px] border-2 border-[#E2001A] bg-white p-5 text-left text-[#14151A] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.5)]">
      <div className="flex items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/taxiya-icon-192.png" alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-[18px] shadow-md" />
        <div className="min-w-0">
          <h2 className="text-[22px] font-black leading-tight tracking-[-0.02em]">{c.title}</h2>
          <p className="mt-1 text-[15px] leading-snug text-[#5B5F6B]">{c.text}</p>
        </div>
      </div>
      <button type="button" onClick={() => void handleInstall()} aria-expanded={helpPlatform !== null} aria-controls="taxiya-install-help" className="ty-btn ty-btn-primary mt-4 w-full !min-h-[56px] text-[18px]"><span aria-hidden="true">↓</span> {c.button}</button>
      {helpPlatform && (
        <div id="taxiya-install-help" role="status" className="mt-4 rounded-2xl bg-[#FFF8D6] p-4">
          <p className="text-[16px] font-extrabold">{helpPlatform === "ios" ? t.iosTitle : helpPlatform === "android" ? t.androidTitle : t.desktopTitle}</p>
          <ol className="mt-3 space-y-2.5">
            {c.steps[helpPlatform].map((step, index) => <li key={step} className="flex items-center gap-3 text-[16px] font-semibold leading-snug"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#E2001A] text-[15px] font-black text-white">{index + 1}</span><span>{step}</span></li>)}
          </ol>
          <button type="button" onClick={() => setHelpPlatform(null)} className="mt-3 min-h-11 rounded-xl bg-[#FFCC00] px-4 text-[15px] font-extrabold text-[#14151A]">{t.close}</button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[14px] font-semibold text-[#5B5F6B]">
        <span>{c.other}</span>
        <button type="button" onClick={() => void handleInstall("ios")} aria-label={`iPhone: ${t.install}`} className="min-h-11 rounded-xl border border-[#E3E5EA] px-4 font-extrabold text-[#14151A]">iPhone</button>
        <button type="button" onClick={() => void handleInstall("android")} aria-label={`Android: ${t.install}`} className="min-h-11 rounded-xl border border-[#E3E5EA] px-4 font-extrabold text-[#14151A]">Android</button>
      </div>
    </section>
  );
}
