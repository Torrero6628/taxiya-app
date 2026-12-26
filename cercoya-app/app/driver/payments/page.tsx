"use client";

import { friendlyError } from "@/lib/friendly-error";
import TaxiyaShell from "../../components/TaxiyaShell";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { formatEuro } from "@/lib/driver-earnings";
import Link from "next/link";
import ReferralCard from "./ReferralCard";
import { useCallback, useEffect, useState } from "react";

const locales: Record<TaxiyaLanguage, string> = { es: "es-ES", en: "en-GB", ru: "ru-RU", fr: "fr-FR", de: "de-DE", it: "it-IT", zh: "zh-CN", nl: "nl-NL", no: "nb-NO" };

const labels = {
  es: {
    title: "Pagos y saldo", back: "Volver al panel", login: "Inicia sesión como conductor.", error: "No se pudieron cargar los datos.", loading: "Cargando…",
    how: "Cómo funciona", howText: "El pasajero te paga a ti en el coche, con tarjeta en tu terminal o en efectivo. TAXIYA cobra un 5 % de cada viaje (tarjeta o efectivo) desde tu saldo de comisiones. Con saldo 0 no recibes viajes hasta recargar.",
    balance: "Saldo de comisiones", low: "Saldo agotado: recarga para conectarte.", methods: "Formas de pago que aceptas", card: "Tarjeta en mi terminal", cash: "Efectivo",
    provider: "Proveedor del terminal (banco, SumUp, myPOS…)", reference: "Nº de terminal o comercio (opcional)", save: "Guardar", saved: "Guardado.",
    topup: "Recargar saldo", topupText: "Haz una transferencia y avísanos aquí. Un administrador la confirma y el saldo se suma.", iban: "IBAN", holder: "Titular", concept: "Concepto",
    noIban: "Los datos bancarios de TAXIYA aún no están configurados. Pregunta al administrador.", amount: "Importe (€)", transferRef: "Referencia de la transferencia",
    send: "He hecho la transferencia", sent: "Aviso enviado. Te avisaremos cuando se confirme.", history: "Movimientos", requests: "Recargas avisadas",
    pending: "pendiente", confirmed: "confirmada", rejected: "rechazada", kinds: { topup: "Recarga", commission: "Comisión 5 %", adjustment: "Ajuste" }, empty: "Sin movimientos.",
    vat: "La comisión lleva IVA; recibirás la factura mensual.",
  },
  en: {
    title: "Payments and balance", back: "Back to dashboard", login: "Sign in as a driver.", error: "Could not load your data.", loading: "Loading…",
    how: "How it works", howText: "Passengers pay you in the car, by card on your terminal or in cash. TAXIYA takes 5% of every trip (card or cash) from your commission balance. With a zero balance you get no trips until you top up.",
    balance: "Commission balance", low: "Balance used up: top up to go online.", methods: "Payment methods you accept", card: "Card on my terminal", cash: "Cash",
    provider: "Terminal provider (bank, SumUp, myPOS…)", reference: "Terminal or merchant no. (optional)", save: "Save", saved: "Saved.",
    topup: "Top up", topupText: "Make a bank transfer and tell us here. An administrator confirms it and the amount is added.", iban: "IBAN", holder: "Account holder", concept: "Reference",
    noIban: "TAXIYA's bank details are not set up yet. Ask the administrator.", amount: "Amount (€)", transferRef: "Transfer reference",
    send: "I have made the transfer", sent: "Notice sent. We will tell you when it is confirmed.", history: "Movements", requests: "Reported top-ups",
    pending: "pending", confirmed: "confirmed", rejected: "rejected", kinds: { topup: "Top-up", commission: "5% commission", adjustment: "Adjustment" }, empty: "No movements.",
    vat: "VAT applies to the commission; you will receive a monthly invoice.",
  },
  ru: {
    title: "Оплата и баланс", back: "К кабинету", login: "Войдите как водитель.", error: "Не удалось загрузить данные.", loading: "Загрузка…",
    how: "Как это работает", howText: "Пассажир платит вам в машине: картой через ваш терминал или наличными. TAXIYA берёт 5 % с каждой поездки (карта или наличные) с вашего баланса комиссий. При нулевом балансе заказы не приходят, пока не пополните.",
    balance: "Баланс комиссий", low: "Баланс закончился: пополните, чтобы выйти на линию.", methods: "Какую оплату вы принимаете", card: "Карта через мой терминал", cash: "Наличные",
    provider: "Поставщик терминала (банк, SumUp, myPOS…)", reference: "Номер терминала или коммерсанта (необязательно)", save: "Сохранить", saved: "Сохранено.",
    topup: "Пополнить баланс", topupText: "Сделайте банковский перевод и сообщите здесь. Администратор подтвердит, и сумма зачислится.", iban: "IBAN", holder: "Получатель", concept: "Назначение",
    noIban: "Банковские реквизиты TAXIYA ещё не настроены. Спросите администратора.", amount: "Сумма (€)", transferRef: "Номер или текст перевода",
    send: "Я сделал перевод", sent: "Сообщение отправлено. Сообщим, когда подтвердим.", history: "Движения по балансу", requests: "Сообщённые пополнения",
    pending: "ждёт проверки", confirmed: "подтверждено", rejected: "отклонено", kinds: { topup: "Пополнение", commission: "Комиссия 5 %", adjustment: "Корректировка" }, empty: "Движений нет.",
    vat: "На комиссию начисляется IVA; ежемесячно вы получите счёт.",
  },
  fr: {
    title: "Paiements et solde", back: "Retour au tableau de bord", login: "Connectez-vous en tant que conducteur.", error: "Impossible de charger les données.", loading: "Chargement…",
    how: "Fonctionnement", howText: "Le passager vous paie dans la voiture, par carte sur votre terminal ou en espèces. TAXIYA prélève 5 % de chaque course (carte ou espèces) sur votre solde de commissions. Avec un solde nul, vous ne recevez plus de courses jusqu’à la recharge.",
    balance: "Solde de commissions", low: "Solde épuisé : rechargez pour vous connecter.", methods: "Moyens de paiement acceptés", card: "Carte sur mon terminal", cash: "Espèces",
    provider: "Fournisseur du terminal (banque, SumUp, myPOS…)", reference: "N° de terminal ou de commerçant (facultatif)", save: "Enregistrer", saved: "Enregistré.",
    topup: "Recharger", topupText: "Faites un virement et prévenez-nous ici. Un administrateur le confirme et le montant est ajouté.", iban: "IBAN", holder: "Titulaire", concept: "Libellé",
    noIban: "Les coordonnées bancaires de TAXIYA ne sont pas encore configurées. Demandez à l’administrateur.", amount: "Montant (€)", transferRef: "Référence du virement",
    send: "J’ai fait le virement", sent: "Avis envoyé. Nous vous préviendrons à la confirmation.", history: "Mouvements", requests: "Recharges signalées",
    pending: "en attente", confirmed: "confirmée", rejected: "refusée", kinds: { topup: "Recharge", commission: "Commission 5 %", adjustment: "Ajustement" }, empty: "Aucun mouvement.",
    vat: "La commission est soumise à la TVA ; vous recevrez une facture mensuelle.",
  }, de: {"title":"Zahlungen und Guthaben","back":"Zurück zum Dashboard","login":"Melde dich als Fahrer an.","error":"Deine Daten konnten nicht geladen werden.","loading":"Wird geladen…","how":"So funktioniert es","howText":"Fahrgäste bezahlen dich im Auto, per Karte an deinem Terminal oder bar. TAXIYA zieht 5 % jeder Fahrt (Karte oder bar) von deinem Provisionsguthaben ab. Bei null Guthaben erhältst du keine Fahrten, bis du aufgeladen hast.","balance":"Provisionsguthaben","low":"Guthaben aufgebraucht: Lade auf, um online zu gehen.","methods":"Zahlungsarten, die du akzeptierst","card":"Karte an meinem Terminal","cash":"Bar","provider":"Terminal-Anbieter (Bank, SumUp, myPOS…)","reference":"Terminal- oder Händlernummer (optional)","save":"Speichern","saved":"Gespeichert.","topup":"Aufladen","topupText":"Mache eine Überweisung und melde sie hier. Ein Administrator bestätigt sie und der Betrag wird gutgeschrieben.","iban":"IBAN","holder":"Kontoinhaber","concept":"Verwendungszweck","noIban":"Die Bankdaten von TAXIYA sind noch nicht eingerichtet. Frag den Administrator.","amount":"Betrag (€)","transferRef":"Überweisungsreferenz","send":"Ich habe überwiesen","sent":"Meldung gesendet. Wir sagen dir Bescheid, wenn sie bestätigt ist.","history":"Bewegungen","requests":"Gemeldete Aufladungen","pending":"ausstehend","confirmed":"bestätigt","rejected":"abgelehnt","kinds":{"topup":"Aufladung","commission":"5 % Provision","adjustment":"Korrektur"},"empty":"Keine Bewegungen.","vat":"Auf die Provision fällt Mehrwertsteuer an; du erhältst eine monatliche Rechnung."}, it: {"title":"Pagamenti e saldo","back":"Torna al pannello","login":"Accedi come autista.","error":"Impossibile caricare i tuoi dati.","loading":"Caricamento…","how":"Come funziona","howText":"I passeggeri ti pagano in auto, con carta sul tuo terminale o in contanti. TAXIYA trattiene il 5 % di ogni corsa (carta o contanti) dal tuo saldo commissioni. Con saldo a zero non ricevi corse finché non ricarichi.","balance":"Saldo commissioni","low":"Saldo esaurito: ricarica per andare online.","methods":"Metodi di pagamento che accetti","card":"Carta sul mio terminale","cash":"Contanti","provider":"Fornitore del terminale (banca, SumUp, myPOS…)","reference":"N. terminale o esercente (facoltativo)","save":"Salva","saved":"Salvato.","topup":"Ricarica","topupText":"Fai un bonifico e comunicalo qui. Un amministratore lo conferma e l'importo viene accreditato.","iban":"IBAN","holder":"Intestatario","concept":"Causale","noIban":"I dati bancari di TAXIYA non sono ancora configurati. Chiedi all'amministratore.","amount":"Importo (€)","transferRef":"Riferimento del bonifico","send":"Ho fatto il bonifico","sent":"Avviso inviato. Ti informeremo quando sarà confermato.","history":"Movimenti","requests":"Ricariche segnalate","pending":"in attesa","confirmed":"confermata","rejected":"respinta","kinds":{"topup":"Ricarica","commission":"Commissione 5 %","adjustment":"Rettifica"},"empty":"Nessun movimento.","vat":"Sulla commissione si applica l'IVA; riceverai una fattura mensile."}, zh: {"title":"付款与余额","back":"返回面板","login":"请以司机身份登录。","error":"无法加载你的数据。","loading":"加载中…","how":"运作方式","howText":"乘客在车上付款给你：在你的终端刷卡或付现金。TAXIYA 从你的佣金余额中扣除每次行程（刷卡或现金）的 5%。余额为零时，充值前将无法接单。","balance":"佣金余额","low":"余额已用完：充值后才能上线。","methods":"你接受的付款方式","card":"在我的终端刷卡","cash":"现金","provider":"终端服务商（银行、SumUp、myPOS…）","reference":"终端号或商户号（可选）","save":"保存","saved":"已保存。","topup":"充值","topupText":"请银行转账并在此告知我们。管理员确认后金额将入账。","iban":"IBAN","holder":"账户持有人","concept":"转账备注","noIban":"TAXIYA 的银行信息尚未设置，请联系管理员。","amount":"金额（€）","transferRef":"转账参考号","send":"我已转账","sent":"通知已发送，确认后我们会告诉你。","history":"账户明细","requests":"已申报的充值","pending":"待处理","confirmed":"已确认","rejected":"已拒绝","kinds":{"topup":"充值","commission":"5% 佣金","adjustment":"调整"},"empty":"暂无明细。","vat":"佣金需缴纳增值税（IVA），你将每月收到发票。"}, nl: {
    title: "Betalingen en saldo", back: "Terug naar het paneel", login: "Log in als chauffeur.", error: "Je gegevens konden niet worden geladen.", loading: "Laden…",
    how: "Zo werkt het", howText: "Passagiers betalen je in de auto, met kaart op je terminal of contant. TAXIYA houdt 5% van elke rit (kaart of contant) in op je commissiesaldo. Met een saldo van nul krijg je geen ritten totdat je opwaardeert.",
    balance: "Commissiesaldo", low: "Saldo op: waardeer op om online te gaan.", methods: "Betaalwijzen die je accepteert", card: "Kaart op mijn terminal", cash: "Contant",
    provider: "Aanbieder van de terminal (bank, SumUp, myPOS…)", reference: "Terminal- of handelaarsnummer (optioneel)", save: "Opslaan", saved: "Opgeslagen.",
    topup: "Opwaarderen", topupText: "Maak het bedrag over en meld het hier. Een beheerder bevestigt het en het bedrag wordt bijgeschreven.", iban: "IBAN", holder: "Rekeninghouder", concept: "Omschrijving",
    noIban: "De bankgegevens van TAXIYA zijn nog niet ingesteld. Vraag het de beheerder.", amount: "Bedrag (€)", transferRef: "Kenmerk van de overboeking",
    send: "Ik heb het bedrag overgemaakt", sent: "Melding verstuurd. We laten het weten zodra het is bevestigd.", history: "Mutaties", requests: "Gemelde opwaarderingen",
    pending: "in behandeling", confirmed: "bevestigd", rejected: "afgewezen", kinds: { topup: "Opwaardering", commission: "Commissie 5%", adjustment: "Correctie" }, empty: "Geen mutaties.",
    vat: "Over de commissie wordt btw berekend; je krijgt elke maand een factuur.",
  }, no: {
    title: "Betalinger og saldo", back: "Tilbake til panelet", login: "Logg inn som sjåfør.", error: "Opplysningene dine kunne ikke lastes.", loading: "Laster…",
    how: "Slik fungerer det", howText: "Passasjerene betaler deg i bilen, med kort på terminalen din eller kontant. TAXIYA trekker 5 % av hver tur (kort eller kontant) fra provisjonssaldoen din. Med null saldo får du ingen turer før du fyller på.",
    balance: "Provisjonssaldo", low: "Saldoen er brukt opp: fyll på for å gå online.", methods: "Betalingsmåter du godtar", card: "Kort på min terminal", cash: "Kontant",
    provider: "Terminalleverandør (bank, SumUp, myPOS…)", reference: "Terminal- eller brukerstedsnummer (valgfritt)", save: "Lagre", saved: "Lagret.",
    topup: "Fyll på", topupText: "Gjør en bankoverføring og meld fra her. En administrator bekrefter, og beløpet legges til.", iban: "IBAN", holder: "Kontoeier", concept: "Melding",
    noIban: "TAXIYAs bankopplysninger er ikke lagt inn ennå. Spør administratoren.", amount: "Beløp (€)", transferRef: "Referanse for overføringen",
    send: "Jeg har overført beløpet", sent: "Meldingen er sendt. Vi sier fra når den er bekreftet.", history: "Bevegelser", requests: "Meldte påfyllinger",
    pending: "venter", confirmed: "bekreftet", rejected: "avvist", kinds: { topup: "Påfylling", commission: "5 % provisjon", adjustment: "Justering" }, empty: "Ingen bevegelser.",
    vat: "Det kommer mva. på provisjonen; du får faktura hver måned.",
  },
} as const;

type Ledger = { id: string; kind: "topup" | "commission" | "adjustment" | "bonus"; amount_cents: number; created_at: string; trip_id: string | null };
type TopupRequest = { id: string; amount_cents: number; transfer_reference: string; status: "pending" | "confirmed" | "rejected"; created_at: string };
const BONUS_LABEL: Record<TaxiyaLanguage, string> = { es: "Bonus TAXIYA", en: "TAXIYA bonus", ru: "Бонус TAXIYA", fr: "Bonus TAXIYA", de: "TAXIYA-Bonus", it: "Bonus TAXIYA", zh: "TAXIYA 奖励", nl: "TAXIYA-bonus", no: "TAXIYA-bonus" };

type Settings = { accepts_card: boolean; accepts_cash: boolean; terminal_provider: string | null; terminal_reference: string | null };

export default function DriverPaymentsPage() {
  const [language] = useTaxiyaLanguage();
  const t = labels[language];
  const [state, setState] = useState<"loading" | "ready" | "login" | "error">("loading");
  const [balance, setBalance] = useState(0);
  const [ledger, setLedger] = useState<Ledger[]>([]);
  const [requests, setRequests] = useState<TopupRequest[]>([]);
  const [acceptsCard, setAcceptsCard] = useState(true);
  const [acceptsCash, setAcceptsCash] = useState(true);
  const [provider, setProvider] = useState("");
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("20");
  const [transferRef, setTransferRef] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [driverId, setDriverId] = useState("");
  const iban = process.env.NEXT_PUBLIC_TAXIYA_TOPUP_IBAN || "";
  const holder = process.env.NEXT_PUBLIC_TAXIYA_TOPUP_HOLDER || "TAXIYA";
  const money = (cents: number) => formatEuro(cents, locales[language]);

  const api = useCallback(async () => {
    const session = await getTaxiyaSession();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!session?.access_token || !url || !key) return null;
    return { url, headers: { apikey: key, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" }, userId: session.user_id };
  }, []);

  const load = useCallback(async () => {
    const ctx = await api();
    if (!ctx) { setState("login"); return; }
    try {
      const [bal, led, req, set] = await Promise.all([
        fetch(ctx.url + "/rest/v1/rpc/get_my_commission_balance", { method: "POST", headers: ctx.headers, body: "{}", cache: "no-store" }),
        fetch(ctx.url + "/rest/v1/driver_commission_ledger?select=id,kind,amount_cents,created_at,trip_id&order=created_at.desc&limit=100", { headers: ctx.headers, cache: "no-store" }),
        fetch(ctx.url + "/rest/v1/driver_topup_requests?select=id,amount_cents,transfer_reference,status,created_at&order=created_at.desc&limit=20", { headers: ctx.headers, cache: "no-store" }),
        fetch(ctx.url + "/rest/v1/driver_payment_settings?select=accepts_card,accepts_cash,terminal_provider,terminal_reference", { headers: ctx.headers, cache: "no-store" }),
      ]);
      if (!bal.ok || !led.ok || !req.ok || !set.ok) throw new Error("load");
      setBalance(Number(await bal.json()) || 0);
      setLedger(await led.json() as Ledger[]);
      setRequests(await req.json() as TopupRequest[]);
      const settings = (await set.json() as Settings[])[0];
      if (settings) {
        setAcceptsCard(settings.accepts_card); setAcceptsCash(settings.accepts_cash);
        setProvider(settings.terminal_provider || ""); setReference(settings.terminal_reference || "");
      }
      setDriverId(ctx.userId || "");
      setState("ready");
    } catch { setState("error"); }
  }, [api]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function rpc(name: string, body: Record<string, unknown>) {
    const ctx = await api();
    if (!ctx) throw new Error(t.login);
    const response = await fetch(ctx.url + "/rest/v1/rpc/" + name, { method: "POST", headers: ctx.headers, body: JSON.stringify(body) });
    const result = await response.json().catch(() => null) as { message?: string } | null;
    if (!response.ok) throw new Error((result && result.message) || t.error);
    return result;
  }

  async function saveSettings() {
    setBusy(true); setMessage("");
    try {
      await rpc("save_my_payment_settings", { p_accepts_card: acceptsCard, p_accepts_cash: acceptsCash, p_terminal_provider: provider, p_terminal_reference: reference });
      setMessage(t.saved);
    } catch (error) { setMessage(friendlyError(error, t.error)); }
    finally { setBusy(false); }
  }

  async function sendTopup() {
    setBusy(true); setMessage("");
    try {
      const cents = Math.round(Number(amount.replace(",", ".")) * 100);
      await rpc("request_balance_topup", { p_amount_cents: cents, p_transfer_reference: transferRef });
      setTransferRef(""); setMessage(t.sent); await load();
    } catch (error) { setMessage(friendlyError(error, t.error)); }
    finally { setBusy(false); }
  }

  const statusLabel = (s: TopupRequest["status"]) => s === "pending" ? t.pending : s === "confirmed" ? t.confirmed : t.rejected;
  const concept = "TAXIYA " + (driverId ? driverId.slice(0, 8).toUpperCase() : "");

  return (
    <TaxiyaShell wide>
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/driver" className="text-lg font-black tracking-[0.17em] text-[#E2001A]">TAXIYA</Link>
        </header>
        <h1 className="text-3xl font-black tracking-tight">{t.title}</h1>
        {state === "loading" && <p className="mt-6 text-sm text-[#625B5B]">{t.loading}</p>}
        {state === "login" && <p role="alert" className="mt-6 rounded-xl bg-[#FFCC00]/30 p-4 text-sm">{t.login}</p>}
        {state === "error" && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{t.error}</p>}
        {state === "ready" && (
          <>
            <div className="mt-6 rounded-2xl border border-[#F2E7E3] p-5">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#625B5B]">{t.balance}</p>
              <p className={"mt-2 text-4xl font-black tabular-nums " + (balance > 0 ? "text-[#E2001A]" : "text-red-700")}>{money(balance)}</p>
              {balance <= 0 && <p role="alert" className="mt-2 text-sm font-bold text-red-700">{t.low}</p>}
            </div>
            <h2 className="mt-8 text-lg font-black">{t.how}</h2>
            <p className="mt-2 text-sm leading-6 text-[#625B5B]">{t.howText}</p>
            <p className="mt-1 text-xs text-[#625B5B]">{t.vat}</p>

            <h2 className="mt-8 text-lg font-black">{t.methods}</h2>
            <div className="mt-3 grid gap-3">
              <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={acceptsCard} onChange={(e) => setAcceptsCard(e.target.checked)} className="h-5 w-5 accent-[#E2001A]" />{t.card}</label>
              {acceptsCard && <>
                <input value={provider} onChange={(e) => setProvider(e.target.value)} maxLength={80} placeholder={t.provider} aria-label={t.provider} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5 text-sm" />
                <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} placeholder={t.reference} aria-label={t.reference} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5 text-sm" />
              </>}
              <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={acceptsCash} onChange={(e) => setAcceptsCash(e.target.checked)} className="h-5 w-5 accent-[#E2001A]" />{t.cash}</label>
              <button type="button" disabled={busy} onClick={() => void saveSettings()} className="rounded-xl bg-[#E2001A] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{t.save}</button>
            </div>

            <h2 className="mt-8 text-lg font-black">{t.topup}</h2>
            <p className="mt-2 text-sm text-[#625B5B]">{t.topupText}</p>
            {iban ? (
              <dl className="mt-3 grid gap-2 rounded-xl bg-[#FFFBF2] p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><dt>{t.iban}</dt><dd className="font-mono font-bold">{iban}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt>{t.holder}</dt><dd className="font-bold">{holder}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt>{t.concept}</dt><dd className="font-mono font-bold">{concept}</dd></div>
              </dl>
            ) : <p className="mt-3 rounded-xl bg-[#FFCC00]/30 p-3 text-sm">{t.noIban}</p>}
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-bold">{t.amount}<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E8D9D4] px-3 py-2.5" /></label>
              <label className="text-sm font-bold sm:col-span-2">{t.transferRef}<input value={transferRef} maxLength={80} onChange={(e) => setTransferRef(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E8D9D4] px-3 py-2.5" /></label>
              <button type="button" disabled={busy || !transferRef.trim()} onClick={() => void sendTopup()} className="rounded-xl border-2 border-[#E2001A] px-4 py-3 text-sm font-bold text-[#E2001A] disabled:opacity-50 sm:col-span-3">{t.send}</button>
            </div>
            {message && <p role="status" className="mt-3 text-sm font-bold text-[#B8000F]">{message}</p>}

            {requests.length > 0 && <>
              <h2 className="mt-8 text-lg font-black">{t.requests}</h2>
              <ul className="mt-3 grid gap-2 text-sm">{requests.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-[#F2E7E3] p-3"><span>{new Date(r.created_at).toLocaleDateString(locales[language])} · {r.transfer_reference}</span><span className="font-bold tabular-nums">{money(r.amount_cents)} · {statusLabel(r.status)}</span></li>
              ))}</ul>
            </>}

            <ReferralCard language={language} />

            <h2 className="mt-8 text-lg font-black">{t.history}</h2>
            {ledger.length === 0 ? <p className="mt-3 text-sm text-[#625B5B]">{t.empty}</p> : (
              <ul className="mt-3 grid gap-2 text-sm">{ledger.map((row) => (
                <li key={row.id} className="flex justify-between gap-2 border-b border-[#F2E7E3] py-2 tabular-nums">
                  <span>{new Date(row.created_at).toLocaleString(locales[language])} · {row.kind === "bonus" ? BONUS_LABEL[language] : t.kinds[row.kind]}</span>
                  <span className={row.amount_cents < 0 ? "font-bold text-red-700" : "font-bold text-green-800"}>{row.amount_cents > 0 ? "+" : ""}{money(row.amount_cents)}</span>
                </li>
              ))}</ul>
            )}
          </>
        )}
        <div className="mt-8"><Link href="/driver" className="text-sm font-bold text-[#E2001A] hover:underline">← {t.back}</Link></div>
      </section>
    </TaxiyaShell>
  );
}
