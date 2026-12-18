"use client";

import Image from "next/image";
import { type TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Language = TaxiyaLanguage;

const copy = {
  es: { title: "Lleva TAXIYA contigo", body: "Escanea el código QR con la cámara de tu móvil. Se abrirá TAXIYA y podrás añadirla a la pantalla de inicio.", scan: "Escanea para abrir TAXIYA", alt: "Código QR para abrir TAXIYA en taxiya.es", install: "Después, pulsa «Instalar TAXIYA»." },
  en: { title: "Take TAXIYA with you", body: "Scan the QR code with your phone camera. TAXIYA will open and you can add it to your home screen.", scan: "Scan to open TAXIYA", alt: "QR code to open TAXIYA at taxiya.es", install: "Then tap “Install TAXIYA”." },
  ru: { title: "Установи TAXIYA на телефон", body: "Отсканируй QR-код камерой телефона. Откроется TAXIYA, после чего приложение можно добавить на главный экран.", scan: "Сканируй, чтобы открыть TAXIYA", alt: "QR-код для перехода на сайт TAXIYA taxiya.es", install: "Затем нажми «Установить TAXIYA»." },
  fr: { title: "Emportez TAXIYA partout", body: "Scannez le QR code avec l’appareil photo du téléphone. TAXIYA s’ouvrira et vous pourrez l’ajouter à l’écran d’accueil.", scan: "Scannez pour ouvrir TAXIYA", alt: "Code QR pour ouvrir TAXIYA sur taxiya.es", install: "Puis appuyez sur « Installer TAXIYA »." }, de: {"title":"Nimm TAXIYA mit","body":"Scanne den QR-Code mit der Handykamera. TAXIYA öffnet sich und du kannst es zum Startbildschirm hinzufügen.","scan":"Scannen, um TAXIYA zu öffnen","alt":"QR-Code zum Öffnen von TAXIYA unter taxiya.es","install":"Tippe dann auf „TAXIYA installieren“."}, it: {"title":"Porta TAXIYA con te","body":"Scansiona il codice QR con la fotocamera del telefono. TAXIYA si aprirà e potrai aggiungerla alla schermata Home.","scan":"Scansiona per aprire TAXIYA","alt":"Codice QR per aprire TAXIYA su taxiya.es","install":"Poi tocca «Installa TAXIYA»."}, zh: {"title":"随身带上 TAXIYA","body":"用手机相机扫描二维码，TAXIYA 将打开，你可以把它添加到主屏幕。","scan":"扫码打开 TAXIYA","alt":"打开 taxiya.es 上 TAXIYA 的二维码","install":"然后点击“安装 TAXIYA”。"},
} as const;

const TAXIYA_URL = "https://taxiya.es/";

export default function DownloadQr({ language }: { language: Language }) {
  const t = copy[language];
  // Static, locally generated QR for the canonical public domain; no third-party request.

  return (
    <section aria-labelledby="taxiya-qr-title" className="border-y border-[#F2E7E3] bg-[#FFF9F0] px-5 py-14 sm:px-8 lg:py-16">
      <div className="mx-auto grid max-w-6xl items-center gap-8 rounded-[2rem] border border-[#F1BF00] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(170,21,27,0.2)] sm:p-9 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#AA151B]">TAXIYA · APP</p>
          <h2 id="taxiya-qr-title" className="mt-3 text-3xl font-black tracking-tight text-[#28191A] sm:text-4xl">{t.title}</h2>
          <p className="mt-4 max-w-2xl text-base leading-7 text-[#625B5B]">{t.body}</p>
          <p className="mt-3 text-sm font-extrabold text-[#AA151B]">{t.scan}</p>
          <p className="mt-1 text-sm text-[#625B5B]">{t.install}</p>
          <a href={TAXIYA_URL} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-[#AA151B] px-6 py-3 text-sm font-extrabold text-white transition hover:bg-[#870F16]">taxiya.es →</a>
        </div>
        <div className="mx-auto w-fit rounded-3xl border-4 border-[#F1BF00] bg-white p-3 text-center">
          <Image src="/taxiya-install-qr.png" width={396} height={396} alt={t.alt} className="block h-56 w-56 [image-rendering:pixelated]" unoptimized loading="lazy" />
          <p className="mt-2 text-xs font-black tracking-[0.16em] text-[#AA151B]">TAXIYA.ES</p>
        </div>
      </div>
    </section>
  );
}
