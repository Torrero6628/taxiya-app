"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { askNotificationPermission, playAlertSound, showSystemNotification } from "@/lib/alerts";
import { bookingReason, rideText, type RideTextKey } from "@/lib/ride-text";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { TAXIYA_LOCALES, type TaxiyaLanguage } from "@/lib/use-taxiya-language";
import RideChat from "./RideChat";

type Booking = { id: string; status: "open" | "taken" | "cancelled" | "expired"; pickup_at: string; time_zone: string; pickup: string; destination: string; payment: string; person: string | null; car?: string | null; plate?: string | null; released?: boolean };
type Lists = { role: "driver" | "passenger"; open: Booking[]; mine: Booking[] };

/** Bookings for a later day. The same block serves the passenger (own list) and the driver (free ones and accepted ones). */
export default function Reservations({ viewer, language, onStarted }: { viewer: "passenger" | "driver"; language: TaxiyaLanguage; onStarted?: () => void }) {
  const [lists, setLists] = useState<Lists | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(0);
  const [hidden, setHidden] = useState<string[]>([]);
  const before = useRef<Lists | null>(null);
  const reminded = useRef<Set<string>>(new Set());
  const T = useCallback((key: RideTextKey) => rideText(language, key), [language]);
  const when = useCallback((b: Booking) => new Date(b.pickup_at).toLocaleString(TAXIYA_LOCALES[language], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: b.time_zone }), [language]);

  const load = useCallback(async () => {
    const session = await getTaxiyaSession();
    const response = session ? await fetch("/api/reservations", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" }).catch(() => null) : null;
    const result = response?.ok ? await response.json().catch(() => null) as Lists | null : null;
    if (!result || result.role !== viewer || !Array.isArray(result.open) || !Array.isArray(result.mine)) return;
    const tell = (title: string, b: Booking, tag: string) => { playAlertSound(); void showSystemNotification("TAXIYA · " + title, when(b) + " · " + b.pickup, "taxiya-booking-" + tag + b.id, viewer === "driver" ? "/driver" : "/trips"); };
    const old = before.current;
    if (old && viewer === "driver") {
      for (const b of result.open) if (!old.open.some((x) => x.id === b.id) && !old.mine.some((x) => x.id === b.id)) tell(T("driverOpen"), b, "new");
      for (const b of result.mine) if (b.status === "cancelled" && old.mine.some((x) => x.id === b.id && x.status === "taken")) tell(T("passengerCancelled"), b, "off");
    }
    if (old && viewer === "passenger") for (const b of result.mine) {
      const prior = old.mine.find((x) => x.id === b.id);
      if (prior?.status === "open" && b.status === "taken") tell(T("taken"), b, "ok");
      if (prior?.status === "taken" && b.status === "open") tell(T("released"), b, "free");
    }
    if (viewer === "driver") for (const b of result.mine) for (const minutes of [60, 30]) {
      const left = (new Date(b.pickup_at).getTime() - Date.now()) / 60000;
      if (b.status === "taken" && left > 0 && left <= minutes && !reminded.current.has(b.id + minutes)) {
        reminded.current.add(b.id + "60"); if (left <= 30) reminded.current.add(b.id + "30");
        tell(T("soon"), b, "soon" + minutes); break;
      }
    }
    // A booking that has just become a ride: show the ride at once.
    if (old && viewer === "passenger" && old.mine.some((b) => (b.status === "open" || b.status === "taken") && !result.mine.some((x) => x.id === b.id))) onStarted?.();
    before.current = result;
    setNow(Date.now()); setLists(result);
  }, [viewer, T, when, onStarted]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), 20000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load]);

  async function act(b: Booking, action: "take" | "release" | "cancel" | "start" | "rescue", ask?: RideTextKey) {
    if (ask && !window.confirm(T(ask))) return;
    askNotificationPermission();
    setBusy(b.id); setNotice("");
    try {
      const session = await getTaxiyaSession();
      const response = session ? await fetch("/api/reservations", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ action, id: b.id }) }).catch(() => null) : null;
      if (!response?.ok) {
        const failure = await response?.json().catch(() => null) as { code?: string } | null;
        setNotice(bookingReason(language, failure?.code));
      } else if (action === "start" || action === "rescue") onStarted?.();
      before.current = null; // My own change is not news.
      await load();
    } finally { setBusy(null); }
  }

  if (!lists) return null;
  const mine = lists.mine.filter((b) => !hidden.includes(b.id));
  if (mine.length === 0 && lists.open.length === 0 && !notice) return null;
  const minutesTo = (b: Booking) => (new Date(b.pickup_at).getTime() - now) / 60000;
  const route = (b: Booking) => <>
    <p className="text-[22px] font-black leading-tight text-[#B8000F] first-letter:uppercase">🗓 {when(b)}</p>
    <p className="mt-2 text-[16px]"><b>{T("from")}:</b> {b.pickup}</p>
    <p className="mt-1 text-[16px]"><b>{T("to")}:</b> {b.destination}</p>
    <p className="mt-1 text-[15px] text-[#5B5F6B]">{T(b.payment === "in_car_cash" ? "cash" : "card")}</p>
  </>;
  const plain = "mt-2 min-h-[48px] w-full rounded-2xl text-[15px] font-bold text-[#5B5F6B] underline underline-offset-4 disabled:opacity-50";

  return (
    <section className={viewer === "driver" ? "order-[-1] mt-6" : "mt-7"}>
      {notice && <p role="alert" className="mb-3 rounded-xl bg-[#fff4e5] p-4 text-[16px] font-semibold text-[#80551b]">{notice}</p>}
      {mine.length > 0 && <h2 className="text-xl font-black">{T(viewer === "driver" ? "driverMine" : "bookings")}</h2>}
      <div className="mt-3 space-y-4">{mine.map((b) => {
        const left = minutesTo(b), soon = viewer === "driver" && b.status === "taken" && left <= 60;
        return <article key={b.id} data-booking={b.id} className={"rounded-3xl border-[3px] bg-white p-4 sm:p-5 " + (soon ? "border-[#E2001A]" : b.status === "taken" ? "border-[#138A36]" : "border-[#FFCC00]")}>
          {soon && <p className="mb-3 rounded-xl bg-[#E2001A] px-4 py-3 text-[17px] font-black text-white">⏰ {T("soon")}</p>}
          {route(b)}
          {viewer === "passenger" && b.status !== "expired" && <div className="mt-3 rounded-2xl bg-[#F1F2F5] p-4">
            {b.released && <p className="mb-2 text-[16px] font-bold text-[#B8000F]">{T("released")}</p>}
            <p className={"text-[17px] font-extrabold " + (b.status === "taken" ? "text-[#138A36]" : "")}>{b.status === "taken" ? "✓ " + T("taken") : "⏳ " + T("open")}</p>
            <p className="mt-1 text-[15px] leading-snug">{T(b.status === "taken" ? "takenText" : "openText")}</p>
            {b.status === "taken" && <div className="mt-2 flex items-center justify-between gap-3"><p className="text-[17px] font-black">{[b.person, b.car].filter(Boolean).join(" · ")}</p>{b.plate && <span className="shrink-0 rounded-lg border-2 border-[#14151A] px-2.5 py-1.5 text-[17px] font-black tracking-wider">{b.plate}</span>}</div>}
          </div>}
          {b.status === "expired" && <p className="mt-3 rounded-2xl bg-[#fff4e5] p-4 text-[16px] font-semibold text-[#80551b]">{T("expired")}</p>}
          {b.status === "cancelled" && <p className="mt-3 rounded-2xl bg-[#E2001A] p-4 text-[17px] font-black text-white">✕ {T("passengerCancelled")}</p>}
          {(b.status === "cancelled" || b.status === "expired") && <button type="button" onClick={() => setHidden((ids) => [...ids, b.id])} className="mt-3 min-h-[48px] w-full rounded-2xl bg-[#F1F2F5] text-[16px] font-extrabold">OK</button>}
          {viewer === "driver" && b.status === "taken" && <>
            {b.person && <p className="mt-2 text-[17px] font-black">🙋 {T("passenger")}: {b.person}</p>}
            {left <= 120 ? <button type="button" disabled={busy !== null} onClick={() => void act(b, "start")} className="ty-btn ty-btn-red mt-4 w-full !min-h-[62px] text-[19px]">🚕 {T("start")}</button> : <p className="mt-3 text-[15px] text-[#5B5F6B]">{T("startLater")}</p>}
          </>}
          {b.status === "taken" && <RideChat reservationId={b.id} viewer={viewer} language={language} />}
          {viewer === "driver" && b.status === "taken" && <button type="button" disabled={busy !== null} onClick={() => void act(b, "release", "releaseAsk")} className={plain}>{T("release")}</button>}
          {viewer === "passenger" && b.status === "taken" && left <= 15 && <button type="button" disabled={busy !== null} onClick={() => void act(b, "rescue", "rescueAsk")} className="ty-btn ty-btn-primary mt-3 w-full !min-h-[56px] text-[17px]">{T("rescue")}</button>}
          {viewer === "passenger" && (b.status === "open" || b.status === "taken") && <button type="button" disabled={busy !== null} onClick={() => void act(b, "cancel", "cancelAsk")} className={plain}>{T("cancel")}</button>}
        </article>;
      })}</div>
      {lists.open.length > 0 && <>
        <h2 className={"text-xl font-black " + (mine.length ? "mt-7" : "")}>{T("driverOpen")}</h2>
        <div className="mt-3 space-y-4">{lists.open.map((b) => <article key={b.id} data-booking={b.id} className="rounded-3xl border-[3px] border-[#FFCC00] bg-[#FFFBEA] p-4 sm:p-5">
          {route(b)}
          <button type="button" disabled={busy !== null} onClick={() => void act(b, "take", "takeAsk")} className="ty-btn ty-btn-primary mt-4 w-full !min-h-[62px] text-[19px]">✓ {T("take")}</button>
        </article>)}</div>
      </>}
    </section>
  );
}
