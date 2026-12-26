"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { formatEuro, payoutTotals, summarizeEarnings, type EarningsDay, type PayoutRow } from "@/lib/driver-earnings";
import Link from "next/link";
import { useEffect, useState } from "react";

const locales: Record<TaxiyaLanguage, string> = { es: "es-ES", en: "en-GB", ru: "ru-RU", fr: "fr-FR", de: "de-DE", it: "it-IT", zh: "zh-CN", nl: "nl-NL", no: "nb-NO" };

const labels = {
  es: { title: "Mis ganancias", back: "Volver al panel", login: "Inicia sesión como conductor para ver tus ganancias.", error: "No se pudieron cargar las ganancias.",
    today: "Hoy", week: "7 días", month: "30 días", trips: "viajes", gross: "Importe", commission: "Comisión TAXIYA (5 %)", net: "Para ti",
    payouts: "Pagos", awaiting: "Esperando valoración del pasajero", released: "Listo para pagar", paid: "Pagado",
    note: "El pago al conductor se libera cuando el pasajero valora el viaje (1 a 5 estrellas).", daily: "Por día", empty: "Aún no hay viajes pagados.", loading: "Cargando…" },
  en: { title: "My earnings", back: "Back to dashboard", login: "Sign in as a driver to see your earnings.", error: "Could not load your earnings.",
    today: "Today", week: "7 days", month: "30 days", trips: "trips", gross: "Fare total", commission: "TAXIYA commission (5%)", net: "You receive",
    payouts: "Payouts", awaiting: "Waiting for the passenger's rating", released: "Ready to pay", paid: "Paid",
    note: "Your payout is released once the passenger rates the trip (1 to 5 stars).", daily: "By day", empty: "No paid trips yet.", loading: "Loading…" },
  ru: { title: "Мой заработок", back: "К кабинету", login: "Войдите как водитель, чтобы увидеть заработок.", error: "Не удалось загрузить заработок.",
    today: "Сегодня", week: "7 дней", month: "30 дней", trips: "поездок", gross: "Сумма поездок", commission: "Комиссия TAXIYA (5 %)", net: "Вам",
    payouts: "Выплаты", awaiting: "Ждём оценку пассажира", released: "Готово к выплате", paid: "Выплачено",
    note: "Выплата водителю открывается, когда пассажир оценит поездку (от 1 до 5 звёзд).", daily: "По дням", empty: "Оплаченных поездок пока нет.", loading: "Загрузка…" },
  fr: { title: "Mes gains", back: "Retour au tableau de bord", login: "Connectez-vous en tant que conducteur pour voir vos gains.", error: "Impossible de charger vos gains.",
    today: "Aujourd’hui", week: "7 jours", month: "30 jours", trips: "trajets", gross: "Total des courses", commission: "Commission TAXIYA (5 %)", net: "Pour vous",
    payouts: "Paiements", awaiting: "En attente de la note du passager", released: "Prêt à payer", paid: "Payé",
    note: "Votre paiement est libéré lorsque le passager note le trajet (1 à 5 étoiles).", daily: "Par jour", empty: "Aucun trajet payé pour le moment.", loading: "Chargement…" }, de: {"title":"Meine Einnahmen","back":"Zurück zum Dashboard","login":"Melde dich als Fahrer an, um deine Einnahmen zu sehen.","error":"Deine Einnahmen konnten nicht geladen werden.","today":"Heute","week":"7 Tage","month":"30 Tage","trips":"Fahrten","gross":"Fahrpreise gesamt","commission":"TAXIYA-Provision (5 %)","net":"Du erhältst","payouts":"Auszahlungen","awaiting":"Wartet auf die Bewertung des Fahrgasts","released":"Bereit zur Auszahlung","paid":"Bezahlt","note":"Deine Auszahlung wird freigegeben, sobald der Fahrgast die Fahrt bewertet (1 bis 5 Sterne).","daily":"Nach Tag","empty":"Noch keine bezahlten Fahrten.","loading":"Wird geladen…"}, it: {"title":"I miei guadagni","back":"Torna al pannello","login":"Accedi come autista per vedere i tuoi guadagni.","error":"Impossibile caricare i tuoi guadagni.","today":"Oggi","week":"7 giorni","month":"30 giorni","trips":"corse","gross":"Totale corse","commission":"Commissione TAXIYA (5 %)","net":"Ricevi","payouts":"Pagamenti","awaiting":"In attesa della valutazione del passeggero","released":"Pronto per il pagamento","paid":"Pagato","note":"Il pagamento viene sbloccato quando il passeggero valuta la corsa (da 1 a 5 stelle).","daily":"Per giorno","empty":"Ancora nessuna corsa pagata.","loading":"Caricamento…"}, zh: {"title":"我的收入","back":"返回面板","login":"请以司机身份登录查看收入。","error":"无法加载你的收入。","today":"今天","week":"7 天","month":"30 天","trips":"次行程","gross":"车费合计","commission":"TAXIYA 佣金（5%）","net":"你的收入","payouts":"结算","awaiting":"等待乘客评分","released":"可结算","paid":"已支付","note":"乘客为行程评分（1 至 5 星）后，你的款项即可结算。","daily":"按天","empty":"还没有已支付的行程。","loading":"加载中…"}, nl: { title: "Mijn inkomsten", back: "Terug naar het paneel", login: "Log in als chauffeur om je inkomsten te zien.", error: "Je inkomsten konden niet worden geladen.",
    today: "Vandaag", week: "7 dagen", month: "30 dagen", trips: "ritten", gross: "Totaal ritprijzen", commission: "Commissie TAXIYA (5%)", net: "Jij ontvangt",
    payouts: "Uitbetalingen", awaiting: "Wachten op de beoordeling van de passagier", released: "Klaar voor uitbetaling", paid: "Betaald",
    note: "Je uitbetaling komt vrij zodra de passagier de rit beoordeelt (1 tot 5 sterren).", daily: "Per dag", empty: "Nog geen betaalde ritten.", loading: "Laden…" }, no: { title: "Mine inntekter", back: "Tilbake til panelet", login: "Logg inn som sjåfør for å se inntektene dine.", error: "Inntektene dine kunne ikke lastes.",
    today: "I dag", week: "7 dager", month: "30 dager", trips: "turer", gross: "Sum turpriser", commission: "TAXIYAs provisjon (5 %)", net: "Du mottar",
    payouts: "Utbetalinger", awaiting: "Venter på passasjerens vurdering", released: "Klar til utbetaling", paid: "Betalt",
    note: "Utbetalingen frigis når passasjeren har vurdert turen (1 til 5 stjerner).", daily: "Per dag", empty: "Ingen betalte turer ennå.", loading: "Laster…" },
} as const;

function todayInSpain() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const part = (name: string) => parts.find((item) => item.type === name)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}

export default function DriverEarningsPage() {
  const [language] = useTaxiyaLanguage();
  const t = labels[language];
  const [days, setDays] = useState<EarningsDay[]>([]);
  const [today, setToday] = useState<string | null>(null);
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "login" | "error">("loading");

  useEffect(() => {
    let active = true;
    (async () => {
      const session = await getTaxiyaSession();
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!session?.access_token || !url || !key) { if (active) setState("login"); return; }
      const headers = { apikey: key, Authorization: "Bearer " + session.access_token };
      try {
        const [earnings, payoutRows] = await Promise.all([
          fetch(url + "/rest/v1/driver_earnings?select=day,trips,gross_cents,commission_cents,net_cents&order=day.desc&limit=60", { headers, cache: "no-store" }),
          fetch(url + "/rest/v1/driver_payouts?select=trip_id,amount_cents,status,created_at&order=created_at.desc&limit=200", { headers, cache: "no-store" }),
        ]);
        if (!earnings.ok || !payoutRows.ok) throw new Error("load");
        if (!active) return;
        setDays(await earnings.json() as EarningsDay[]);
        setPayouts(await payoutRows.json() as PayoutRow[]);
        setToday(todayInSpain());
        setState("ready");
      } catch { if (active) setState("error"); }
    })();
    return () => { active = false; };
  }, []);

  const summary = today === null ? null : summarizeEarnings(days, today);
  const totals = payoutTotals(payouts);
  const money = (cents: number) => formatEuro(cents, locales[language]);
  const periods = [["today", t.today], ["week", t.week], ["month", t.month]] as const;

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A] sm:py-14">
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/driver" className="text-lg font-black tracking-[0.17em] text-[#E2001A]">TAXIYA</Link>
        </header>
        <h1 className="text-3xl font-black tracking-tight">{t.title}</h1>

        {state === "loading" && <p className="mt-6 text-sm text-[#625B5B]">{t.loading}</p>}
        {state === "login" && <p role="alert" className="mt-6 rounded-xl bg-[#FFCC00]/30 p-4 text-sm">{t.login}</p>}
        {state === "error" && <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800">{t.error}</p>}

        {state === "ready" && summary && (
          <>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {periods.map(([key, label]) => (
                <div key={key} className="rounded-2xl border border-[#F2E7E3] p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#625B5B]">{label}</p>
                  <p className="mt-2 text-2xl font-black tabular-nums text-[#E2001A]">{money(summary[key].net)}</p>
                  <p className="mt-1 text-xs text-[#625B5B]">{summary[key].trips} {t.trips} · {t.gross} {money(summary[key].gross)}</p>
                  <p className="text-xs text-[#625B5B]">{t.commission}: {money(summary[key].commission)}</p>
                </div>
              ))}
            </div>

            {/* Passengers pay the driver in the car: payouts exist only for old card trips. */}
            {payouts.length > 0 && <>
            <h2 className="mt-8 text-lg font-black">{t.payouts}</h2>
            <dl className="mt-3 grid gap-2 text-sm">
              <div className="flex justify-between gap-3 rounded-xl bg-[#FFFBF2] p-3"><dt>{t.awaiting}</dt><dd className="font-bold tabular-nums">{money(totals.awaitingRating)}</dd></div>
              <div className="flex justify-between gap-3 rounded-xl bg-[#FFFBF2] p-3"><dt>{t.released}</dt><dd className="font-bold tabular-nums">{money(totals.released)}</dd></div>
              <div className="flex justify-between gap-3 rounded-xl bg-[#FFFBF2] p-3"><dt>{t.paid}</dt><dd className="font-bold tabular-nums">{money(totals.paid)}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-[#625B5B]">{t.note}</p>
            </>}

            <h2 className="mt-8 text-lg font-black">{t.daily}</h2>
            {days.length === 0 ? <p className="mt-3 text-sm text-[#625B5B]">{t.empty}</p> : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-sm">
                  <thead><tr className="border-b border-[#F2E7E3] text-xs uppercase tracking-[0.1em] text-[#625B5B]"><th className="py-2">&nbsp;</th><th className="py-2">{t.trips}</th><th className="py-2">{t.gross}</th><th className="py-2">{t.net}</th></tr></thead>
                  <tbody>{days.slice(0, 30).map((row) => (
                    <tr key={row.day} className="border-b border-[#F2E7E3] tabular-nums"><td className="py-2">{row.day}</td><td>{row.trips}</td><td>{money(row.gross_cents)}</td><td className="font-bold">{money(row.net_cents)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </>
        )}
        <div className="mt-8"><Link href="/driver" className="text-sm font-bold text-[#E2001A] hover:underline">← {t.back}</Link></div>
      </section>
    </main>
  );
}
