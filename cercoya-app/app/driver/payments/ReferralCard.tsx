"use client";

import { useCallback, useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { formatEuro } from "@/lib/driver-earnings";
import { TAXIYA_LOCALES, type TaxiyaLanguage } from "@/lib/use-taxiya-language";

// "Invite a colleague": every driver has a personal code and link. When the invited driver
// completes the minimum number of trips, both get a commission-balance bonus.
type Stats = { invited: number; rewarded: number; bonus_cents: number; min_trips: number };

const TEXT: Record<TaxiyaLanguage, { title: string; text: (bonus: string, trips: number) => string; code: string; share: string; copy: string; copied: string; invited: string; rewarded: string; message: (link: string, bonus: string) => string }> = {
  es: { title: "Invita a un compañero", text: (b, n) => `Cuando tu compañero haga ${n} viajes con TAXIYA, los dos recibís ${b} de saldo.`, code: "Tu código", share: "Enviar por WhatsApp", copy: "Copiar enlace", copied: "Enlace copiado.", invited: "Invitados", rewarded: "Con bonus", message: (l, b) => `Únete a TAXIYA: solo 5 % de comisión y el pasajero te paga a ti en el coche. Regístrate con mi enlace y te llevas ${b} de saldo: ${l}` },
  en: { title: "Invite a colleague", text: (b, n) => `When your colleague completes ${n} trips with TAXIYA, you both get ${b} of balance.`, code: "Your code", share: "Send by WhatsApp", copy: "Copy link", copied: "Link copied.", invited: "Invited", rewarded: "Bonus paid", message: (l, b) => `Join TAXIYA: only 5% commission and passengers pay you in the car. Sign up with my link and get ${b} of balance: ${l}` },
  ru: { title: "Пригласите коллегу", text: (b, n) => `Когда коллега сделает ${n} поездок в TAXIYA, вы оба получите ${b} на баланс.`, code: "Ваш код", share: "Отправить в WhatsApp", copy: "Скопировать ссылку", copied: "Ссылка скопирована.", invited: "Приглашено", rewarded: "С бонусом", message: (l, b) => `Подключайся к TAXIYA: комиссия всего 5 %, пассажир платит тебе в машине. Регистрируйся по моей ссылке и получи ${b} на баланс: ${l}` },
  fr: { title: "Invitez un collègue", text: (b, n) => `Quand votre collègue aura fait ${n} courses avec TAXIYA, vous recevrez tous les deux ${b} de solde.`, code: "Votre code", share: "Envoyer par WhatsApp", copy: "Copier le lien", copied: "Lien copié.", invited: "Invités", rewarded: "Bonus versé", message: (l, b) => `Rejoins TAXIYA : seulement 5 % de commission et le passager te paie dans la voiture. Inscris-toi avec mon lien et reçois ${b} de solde : ${l}` },
  de: { title: "Lade einen Kollegen ein", text: (b, n) => `Wenn dein Kollege ${n} Fahrten mit TAXIYA gemacht hat, bekommt ihr beide ${b} Guthaben.`, code: "Dein Code", share: "Per WhatsApp senden", copy: "Link kopieren", copied: "Link kopiert.", invited: "Eingeladen", rewarded: "Bonus erhalten", message: (l, b) => `Mach mit bei TAXIYA: nur 5 % Provision, der Fahrgast bezahlt dich im Auto. Registriere dich mit meinem Link und bekomme ${b} Guthaben: ${l}` },
  it: { title: "Invita un collega", text: (b, n) => `Quando il tuo collega avrà fatto ${n} corse con TAXIYA, riceverete entrambi ${b} di saldo.`, code: "Il tuo codice", share: "Invia su WhatsApp", copy: "Copia link", copied: "Link copiato.", invited: "Invitati", rewarded: "Bonus ricevuto", message: (l, b) => `Unisciti a TAXIYA: solo 5 % di commissione e il passeggero ti paga in auto. Registrati con il mio link e ricevi ${b} di saldo: ${l}` },
  zh: { title: "邀请同行", text: (b, n) => `你邀请的同行在 TAXIYA 完成 ${n} 次行程后，你们两人各得 ${b} 余额。`, code: "你的邀请码", share: "通过 WhatsApp 发送", copy: "复制链接", copied: "链接已复制。", invited: "已邀请", rewarded: "已获奖励", message: (l, b) => `加入 TAXIYA：佣金只有 5%，乘客在车上直接付钱给你。用我的链接注册，可得 ${b} 余额：${l}` }, nl: { title: "Nodig een collega uit", text: (b, n) => `Als je collega ${n} ritten met TAXIYA heeft voltooid, krijgen jullie allebei ${b} saldo.`, code: "Jouw code", share: "Versturen via WhatsApp", copy: "Link kopiëren", copied: "Link gekopieerd.", invited: "Uitgenodigd", rewarded: "Bonus betaald", message: (l, b) => `Kom bij TAXIYA: slechts 5% commissie en passagiers betalen je in de auto. Meld je aan via mijn link en krijg ${b} saldo: ${l}` }, no: { title: "Inviter en kollega", text: (b, n) => `Når kollegaen din har fullført ${n} turer med TAXIYA, får dere begge ${b} i saldo.`, code: "Koden din", share: "Send med WhatsApp", copy: "Kopier lenke", copied: "Lenken er kopiert.", invited: "Invitert", rewarded: "Bonus utbetalt", message: (l, b) => `Bli med i TAXIYA: bare 5 % provisjon, og passasjerene betaler deg i bilen. Registrer deg med lenken min og få ${b} i saldo: ${l}` },
};

export default function ReferralCard({ language }: { language: TaxiyaLanguage }) {
  const t = TEXT[language];
  const [code, setCode] = useState("");
  const [stats, setStats] = useState<Stats | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    const session = await getTaxiyaSession();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session?.access_token || !url || !key) return;
    const headers = { apikey: key, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" };
    const [codeResponse, statsResponse] = await Promise.all([
      fetch(url + "/rest/v1/rpc/get_my_referral_code", { method: "POST", headers, body: "{}", cache: "no-store" }),
      fetch(url + "/rest/v1/rpc/get_my_referral_stats", { method: "POST", headers, body: "{}", cache: "no-store" }),
    ]);
    if (codeResponse.ok) setCode(String(await codeResponse.json() || ""));
    if (statsResponse.ok) setStats(((await statsResponse.json()) as Stats[])[0] || null);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  if (!code || !stats) return null;
  const link = (typeof window !== "undefined" ? window.location.origin : "https://taxiya.es") + "/register?role=driver&ref=" + code;
  const bonus = formatEuro(stats.bonus_cents, TAXIYA_LOCALES[language]);

  async function copy() {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <section className="mt-6 rounded-2xl border-2 border-[#FFCC00] bg-[#FFF8E1] p-5">
      <h2 className="text-lg font-black">🎁 {t.title}</h2>
      <p className="mt-1 text-sm text-[#625B5B]">{t.text(bonus, stats.min_trips)}</p>
      <p className="mt-3 text-sm">{t.code}: <span className="font-mono text-lg font-black tracking-widest">{code}</span></p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={"https://wa.me/?text=" + encodeURIComponent(t.message(link, bonus))} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white">{t.share}</a>
        <button type="button" onClick={() => void copy()} className="rounded-xl border-2 border-[#E2001A] px-4 py-2 text-sm font-bold text-[#E2001A]">{t.copy}</button>
      </div>
      {copied && <p role="status" className="mt-2 text-xs font-bold text-green-800">{t.copied}</p>}
      <p className="mt-3 text-xs text-[#625B5B]">{t.invited}: <strong>{stats.invited}</strong> · {t.rewarded}: <strong>{stats.rewarded}</strong></p>
    </section>
  );
}
