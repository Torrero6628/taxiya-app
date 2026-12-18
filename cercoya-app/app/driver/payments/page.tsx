"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaLanguage, type TaxiyaLanguage } from "@/lib/use-taxiya-language";
import { formatEuro } from "@/lib/driver-earnings";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const locales: Record<TaxiyaLanguage, string> = { es: "es-ES", en: "en-GB", ru: "ru-RU", fr: "fr-FR" };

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
  },
} as const;

type Ledger = { id: string; kind: "topup" | "commission" | "adjustment"; amount_cents: number; created_at: string; trip_id: string | null };
type TopupRequest = { id: string; amount_cents: number; transfer_reference: string; status: "pending" | "confirmed" | "rejected"; created_at: string };
type Settings = { accepts_card: boolean; accepts_cash: boolean; terminal_provider: string | null; terminal_reference: string | null };

export default function DriverPaymentsPage() {
  const [language, setLanguage] = useTaxiyaLanguage();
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
    } catch (error) { setMessage(error instanceof Error ? error.message : t.error); }
    finally { setBusy(false); }
  }

  async function sendTopup() {
    setBusy(true); setMessage("");
    try {
      const cents = Math.round(Number(amount.replace(",", ".")) * 100);
      await rpc("request_balance_topup", { p_amount_cents: cents, p_transfer_reference: transferRef });
      setTransferRef(""); setMessage(t.sent); await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : t.error); }
    finally { setBusy(false); }
  }

  const statusLabel = (s: TopupRequest["status"]) => s === "pending" ? t.pending : s === "confirmed" ? t.confirmed : t.rejected;
  const concept = "TAXIYA " + (driverId ? driverId.slice(0, 8).toUpperCase() : "");

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A] sm:py-14">
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/driver" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
          <div className="flex gap-1 rounded-full border border-[#E8D9D4] bg-white p-1">
            {(["es", "en", "ru", "fr"] as const).map((code) => (
              <button key={code} type="button" onClick={() => setLanguage(code)}
                className={language === code ? "rounded-full bg-[#AA151B] px-3 py-2 text-xs font-bold text-white" : "rounded-full px-3 py-2 text-xs font-bold text-[#625B5B]"}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </header>
        <h1 className="text-3xl font-black tracking-tight">{t.title}</h1>
        {state === "loading" && <p className="mt-6 text-sm text-[#625B5B]">{t.loading}</p>}
        {state === "login" && <p role="alert" className="mt-6 rounded-xl bg-[#F1BF00]/30 p-4 text-sm">{t.login}</p>}
        {state === "error" && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{t.error}</p>}
        {state === "ready" && (
          <>
            <div className="mt-6 rounded-2xl border border-[#F2E7E3] p-5">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#625B5B]">{t.balance}</p>
              <p className={"mt-2 text-4xl font-black tabular-nums " + (balance > 0 ? "text-[#AA151B]" : "text-red-700")}>{money(balance)}</p>
              {balance <= 0 && <p role="alert" className="mt-2 text-sm font-bold text-red-700">{t.low}</p>}
            </div>
            <h2 className="mt-8 text-lg font-black">{t.how}</h2>
            <p className="mt-2 text-sm leading-6 text-[#625B5B]">{t.howText}</p>
            <p className="mt-1 text-xs text-[#625B5B]">{t.vat}</p>

            <h2 className="mt-8 text-lg font-black">{t.methods}</h2>
            <div className="mt-3 grid gap-3">
              <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={acceptsCard} onChange={(e) => setAcceptsCard(e.target.checked)} className="h-5 w-5 accent-[#AA151B]" />{t.card}</label>
              {acceptsCard && <>
                <input value={provider} onChange={(e) => setProvider(e.target.value)} maxLength={80} placeholder={t.provider} aria-label={t.provider} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5 text-sm" />
                <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} placeholder={t.reference} aria-label={t.reference} className="rounded-xl border border-[#E8D9D4] px-3 py-2.5 text-sm" />
              </>}
              <label className="flex items-center gap-3 text-sm font-bold"><input type="checkbox" checked={acceptsCash} onChange={(e) => setAcceptsCash(e.target.checked)} className="h-5 w-5 accent-[#AA151B]" />{t.cash}</label>
              <button type="button" disabled={busy} onClick={() => void saveSettings()} className="rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-bold text-white disabled:opacity-50">{t.save}</button>
            </div>

            <h2 className="mt-8 text-lg font-black">{t.topup}</h2>
            <p className="mt-2 text-sm text-[#625B5B]">{t.topupText}</p>
            {iban ? (
              <dl className="mt-3 grid gap-2 rounded-xl bg-[#FFFBF2] p-4 text-sm">
                <div className="flex flex-wrap justify-between gap-2"><dt>{t.iban}</dt><dd className="font-mono font-bold">{iban}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt>{t.holder}</dt><dd className="font-bold">{holder}</dd></div>
                <div className="flex flex-wrap justify-between gap-2"><dt>{t.concept}</dt><dd className="font-mono font-bold">{concept}</dd></div>
              </dl>
            ) : <p className="mt-3 rounded-xl bg-[#F1BF00]/30 p-3 text-sm">{t.noIban}</p>}
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-bold">{t.amount}<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E8D9D4] px-3 py-2.5" /></label>
              <label className="text-sm font-bold sm:col-span-2">{t.transferRef}<input value={transferRef} maxLength={80} onChange={(e) => setTransferRef(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E8D9D4] px-3 py-2.5" /></label>
              <button type="button" disabled={busy || !transferRef.trim()} onClick={() => void sendTopup()} className="rounded-xl border-2 border-[#AA151B] px-4 py-3 text-sm font-bold text-[#AA151B] disabled:opacity-50 sm:col-span-3">{t.send}</button>
            </div>
            {message && <p role="status" className="mt-3 text-sm font-bold text-[#870F16]">{message}</p>}

            {requests.length > 0 && <>
              <h2 className="mt-8 text-lg font-black">{t.requests}</h2>
              <ul className="mt-3 grid gap-2 text-sm">{requests.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 rounded-xl border border-[#F2E7E3] p-3"><span>{new Date(r.created_at).toLocaleDateString(locales[language])} · {r.transfer_reference}</span><span className="font-bold tabular-nums">{money(r.amount_cents)} · {statusLabel(r.status)}</span></li>
              ))}</ul>
            </>}

            <h2 className="mt-8 text-lg font-black">{t.history}</h2>
            {ledger.length === 0 ? <p className="mt-3 text-sm text-[#625B5B]">{t.empty}</p> : (
              <ul className="mt-3 grid gap-2 text-sm">{ledger.map((row) => (
                <li key={row.id} className="flex justify-between gap-2 border-b border-[#F2E7E3] py-2 tabular-nums">
                  <span>{new Date(row.created_at).toLocaleString(locales[language])} · {t.kinds[row.kind]}</span>
                  <span className={row.amount_cents < 0 ? "font-bold text-red-700" : "font-bold text-green-800"}>{row.amount_cents > 0 ? "+" : ""}{money(row.amount_cents)}</span>
                </li>
              ))}</ul>
            )}
          </>
        )}
        <div className="mt-8"><Link href="/driver" className="text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link></div>
      </section>
    </main>
  );
}
