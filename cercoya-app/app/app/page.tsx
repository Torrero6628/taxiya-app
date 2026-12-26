"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { pick, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { TaxiyaPin, TaxiyaWordmark } from "../components/TaxiyaLogo";

// Landing page for the QR code: offers the Android app, shows iPhone home-screen steps, and always a link to the site.
const APK = "https://github.com/Torrero6628/taxiya-app/releases/download/android-test/taxiya.apk";

export default function AppLanding() {
  const [language] = useTaxiyaLanguage();
  const [device, setDevice] = useState<"android" | "ios" | "other">("other");
  useEffect(() => {
    const ua = navigator.userAgent || "";
    const kind = /android/i.test(ua) ? "android" : /iphone|ipad|ipod/i.test(ua) ? "ios" : "other";
    const timer = window.setTimeout(() => setDevice(kind), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const android = <a href={APK} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-[#171717] px-5 py-4 text-lg font-extrabold text-[#FFCC00]">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M12 3v12M6 11l6 6 6-6M4 21h16" /></svg>
    {pick(language, { es: "Descargar app Android", en: "Download Android app", ru: "Скачать приложение Android", fr: "Télécharger l’app Android", de: "Android-App herunterladen", it: "Scarica l’app Android", zh: "下载 Android 应用", nl: "Android-app downloaden", no: "Last ned Android-appen" })}
  </a>;

  return (
    <main className="min-h-screen bg-[#FFCC00] px-5 py-10 text-[#28191A]">
      <div className="mx-auto max-w-md rounded-[2rem] bg-white p-7 shadow-[0_30px_80px_-30px_rgba(226,0,26,0.45)]">
        <div className="flex items-center gap-3"><TaxiyaPin size={56} /><TaxiyaWordmark className="text-4xl" /></div>
        <h1 className="mt-6 text-3xl font-black leading-tight">{pick(language, { es: "Tu taxi en la Costa Blanca", en: "Your taxi on the Costa Blanca", ru: "Твоё такси на Коста-Бланке", fr: "Votre taxi sur la Costa Blanca", de: "Dein Taxi an der Costa Blanca", it: "Il tuo taxi in Costa Blanca", zh: "你在白色海岸的出租车", nl: "Jouw taxi aan de Costa Blanca", no: "Din taxi på Costa Blanca" })}</h1>
        <p className="mt-2 text-base leading-7 text-[#625B5B]">{pick(language, { es: "Pide un taxi en un toque. Pagas al conductor con tarjeta o efectivo.", en: "Book a taxi in one tap. Pay the driver by card or cash.", ru: "Закажи такси в одно касание. Оплата водителю картой или наличными.", fr: "Réservez un taxi en un clic. Payez le chauffeur par carte ou en espèces.", de: "Taxi mit einem Tipp. Bezahlung beim Fahrer mit Karte oder bar.", it: "Prenota un taxi con un tocco. Paghi l’autista con carta o contanti.", zh: "一键叫出租车，可用银行卡或现金向司机付款。", nl: "Bestel met één tik een taxi. Betaal de chauffeur met kaart of contant.", no: "Bestill taxi med ett trykk. Betal sjåføren med kort eller kontant." })}</p>

        <div className="mt-7 grid gap-3">
          {device !== "ios" && android}
          <Link href="/" className="flex min-h-14 items-center justify-center rounded-2xl bg-[#E2001A] px-5 py-4 text-lg font-extrabold text-white">{pick(language, { es: "Abrir TAXIYA ahora", en: "Open TAXIYA now", ru: "Открыть TAXIYA сейчас", fr: "Ouvrir TAXIYA maintenant", de: "TAXIYA jetzt öffnen", it: "Apri TAXIYA ora", zh: "立即打开 TAXIYA", nl: "TAXIYA nu openen", no: "Åpne TAXIYA nå" })} →</Link>
          <Link href="/register?role=driver" className="flex min-h-12 items-center justify-center rounded-2xl border-2 border-[#171717] px-5 py-3 font-extrabold">{pick(language, { es: "Soy taxista: registrarme", en: "I'm a driver: sign up", ru: "Я таксист: регистрация", fr: "Je suis chauffeur : m’inscrire", de: "Ich bin Fahrer: registrieren", it: "Sono un autista: registrati", zh: "我是司机：注册", nl: "Ik ben chauffeur: aanmelden", no: "Jeg er sjåfør: registrer meg" })}</Link>
        </div>

        {device === "ios" && <div className="mt-6 rounded-2xl bg-[#FFF7E0] p-5 text-sm leading-6">
          <p className="font-extrabold">{pick(language, { es: "Instalar en iPhone", en: "Install on iPhone", ru: "Установить на iPhone", fr: "Installer sur iPhone", de: "Auf dem iPhone installieren", it: "Installa su iPhone", zh: "在 iPhone 上安装", nl: "Installeren op iPhone", no: "Installer på iPhone" })}</p>
          <p className="mt-1">{pick(language, { es: "En Safari pulsa Compartir y luego «Añadir a pantalla de inicio».", en: "In Safari tap Share, then “Add to Home Screen”.", ru: "В Safari нажми «Поделиться», затем «На экран „Домой“».", fr: "Dans Safari, touchez Partager puis « Sur l’écran d’accueil ».", de: "Tippe in Safari auf Teilen und dann auf „Zum Home-Bildschirm“.", it: "In Safari tocca Condividi e poi «Aggiungi alla schermata Home».", zh: "在 Safari 中点击“分享”，再点“添加到主屏幕”。", nl: "Tik in Safari op Deel en daarna op ‘Zet op beginscherm’.", no: "Trykk Del i Safari, deretter «Legg til på Hjem-skjerm»." })}</p>
        </div>}
        {device === "android" && <p className="mt-4 text-xs leading-5 text-[#625B5B]">{pick(language, { es: "Si el teléfono pregunta, permite instalar desde esta fuente.", en: "If your phone asks, allow installing from this source.", ru: "Если телефон спросит, разреши установку из этого источника.", fr: "Si le téléphone le demande, autorisez l’installation depuis cette source.", de: "Wenn das Handy fragt, erlaube die Installation aus dieser Quelle.", it: "Se il telefono lo chiede, consenti l’installazione da questa fonte.", zh: "如手机提示，请允许从此来源安装。", nl: "Vraagt je telefoon erom, sta dan installeren vanuit deze bron toe.", no: "Hvis telefonen spør, tillat installasjon fra denne kilden." })}</p>}
      </div>
    </main>
  );
}
