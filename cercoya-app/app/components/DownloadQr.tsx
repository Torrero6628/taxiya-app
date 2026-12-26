"use client";

import Image from "next/image";
import { type TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Language = TaxiyaLanguage;

const copy = {
  es: { title: "Lleva TAXIYA contigo", body: "Escanea el código QR con la cámara de tu móvil. Se abrirá TAXIYA y podrás añadirla a la pantalla de inicio.", scan: "Escanea para abrir TAXIYA", alt: "Código QR para abrir TAXIYA en taxiya.es", install: "Después, pulsa «Instalar ahora»." },
  en: { title: "Take TAXIYA with you", body: "Scan the QR code with your phone camera. TAXIYA will open and you can add it to your home screen.", scan: "Scan to open TAXIYA", alt: "QR code to open TAXIYA at taxiya.es", install: "Then tap “Install now”." },
  ru: { title: "Установи TAXIYA на телефон", body: "Отсканируй QR-код камерой телефона. Откроется TAXIYA, после чего приложение можно добавить на главный экран.", scan: "Сканируй, чтобы открыть TAXIYA", alt: "QR-код для перехода на сайт TAXIYA taxiya.es", install: "Затем нажми «Установить сейчас»." },
  fr: { title: "Emportez TAXIYA partout", body: "Scannez le QR code avec l’appareil photo du téléphone. TAXIYA s’ouvrira et vous pourrez l’ajouter à l’écran d’accueil.", scan: "Scannez pour ouvrir TAXIYA", alt: "Code QR pour ouvrir TAXIYA sur taxiya.es", install: "Puis appuyez sur «Installer maintenant»." }, de: {"title":"Nimm TAXIYA mit","body":"Scanne den QR-Code mit der Handykamera. TAXIYA öffnet sich und du kannst es zum Startbildschirm hinzufügen.","scan":"Scannen, um TAXIYA zu öffnen","alt":"QR-Code zum Öffnen von TAXIYA unter taxiya.es","install":"Tippe dann auf „Jetzt installieren“."}, it: {"title":"Porta TAXIYA con te","body":"Scansiona il codice QR con la fotocamera del telefono. TAXIYA si aprirà e potrai aggiungerla alla schermata Home.","scan":"Scansiona per aprire TAXIYA","alt":"Codice QR per aprire TAXIYA su taxiya.es","install":"Poi tocca «Installa ora»."}, zh: {"title":"随身带上 TAXIYA","body":"用手机相机扫描二维码，TAXIYA 将打开，你可以把它添加到主屏幕。","scan":"扫码打开 TAXIYA","alt":"打开 taxiya.es 上 TAXIYA 的二维码","install":"然后点击“立即安装”。"}, nl: { title: "Neem TAXIYA mee", body: "Scan de QR-code met de camera van je telefoon. TAXIYA gaat open en je kunt het op je beginscherm zetten.", scan: "Scan om TAXIYA te openen", alt: "QR-code om TAXIYA te openen op taxiya.es", install: "Tik daarna op ‘Nu installeren’." }, no: { title: "Ta med deg TAXIYA", body: "Skann QR-koden med telefonkameraet. TAXIYA åpnes, og du kan legge den til på startskjermen.", scan: "Skann for å åpne TAXIYA", alt: "QR-kode for å åpne TAXIYA på taxiya.es", install: "Trykk deretter «Installer nå»." },
} as const;

const TAXIYA_URL = "https://taxiya.es/";

export default function DownloadQr({ language }: { language: Language }) {
  const t = copy[language];
  // Static, locally generated QR for the canonical public domain; no third-party request.

  return (
    <section aria-labelledby="taxiya-qr-title" className="px-4 py-10 sm:px-8 lg:py-14">
      <div className="mx-auto grid max-w-6xl items-center gap-8 rounded-[2rem] border-l-[8px] border-[#E2001A] bg-[#FFCC00] p-6 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] sm:p-9 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#E2001A]">TAXIYA · APP</p>
          <h2 id="taxiya-qr-title" className="mt-3 text-3xl font-black tracking-tight text-[#E2001A] sm:text-4xl">{t.title}</h2>
          <p className="mt-4 max-w-2xl text-lg font-semibold leading-8 text-[#1d1d1d]">{t.body}</p>
          <p className="mt-3 text-base font-extrabold text-[#B8000F]">{t.scan}</p>
          <p className="mt-1 text-base font-semibold text-[#1d1d1d]">{t.install}</p>
          <a href={TAXIYA_URL} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#E2001A] px-6 py-3 text-sm font-extrabold text-white transition hover:bg-[#B8000F]">taxiya.es →</a>
        </div>
        <div className="mx-auto w-fit rounded-3xl border-4 border-[#FFCC00] bg-white p-3 text-center">
          <Image src="/taxiya-install-qr.png" width={420} height={420} alt={t.alt} className="block h-60 w-60" unoptimized loading="lazy" />
          <p className="mt-2 text-xs font-black tracking-[0.16em] text-[#E2001A]">TAXIYA.ES</p>
        </div>
      </div>
    </section>
  );
}
