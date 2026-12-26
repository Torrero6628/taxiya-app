"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { playAlertSound, showSystemNotification } from "@/lib/alerts";
import type { QuickCode } from "@/lib/ride-requests";
import { quickText, rideText } from "@/lib/ride-text";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { TAXIYA_LOCALES, type TaxiyaLanguage } from "@/lib/use-taxiya-language";

type Message = { id: number; kind: "text" | "quick" | "place"; body: string | null; latitude: number | null; longitude: number | null; created_at: string; mine: boolean };
const PHRASES: Record<"passenger" | "driver", QuickCode[]> = {
  passenger: ["at_door", "two_minutes", "luggage", "wait_please", "ok"],
  driver: ["arrived", "five_minutes", "traffic", "where_are_you", "ok"],
};

/** Chat of one ride or booking. Closed it is a single button with the last message; no phone numbers are shared. */
export default function RideChat({ tripId, reservationId, viewer, language }: { tripId?: string; reservationId?: string; viewer: "passenger" | "driver"; language: TaxiyaLanguage }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isOpen, setIsOpen] = useState(true);
  const [shown, setShown] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [seen, setSeen] = useState(0);
  const last = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const T = (key: Parameters<typeof rideText>[1]) => rideText(language, key);
  const query = tripId ? "trip_id=" + tripId : "reservation_id=" + reservationId;
  const store = "taxiya_chat_" + (tripId || reservationId);

  const load = useCallback(async () => {
    const session = await getTaxiyaSession();
    const response = session ? await fetch("/api/chat?" + query, { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" }).catch(() => null) : null;
    const result = response?.ok ? await response.json().catch(() => null) as { open: boolean; messages: Message[] } | null : null;
    if (!Array.isArray(result?.messages)) return;
    setMessages(result.messages); setIsOpen(result.open);
    const newest = result.messages.filter((m) => !m.mine).at(-1);
    if (last.current === null) {
      let read = 0;
      try { read = Number(localStorage.getItem(store)) || 0; } catch { /* private mode */ }
      setSeen((value) => Math.max(value, read));
    } else if (newest && newest.id > last.current) {
      playAlertSound();
      const body = newest.kind === "quick" ? quickText(language, newest.body || "") : newest.kind === "place" ? rideText(language, "place") : newest.body || "";
      void showSystemNotification("TAXIYA · " + rideText(language, "newMessage"), body, "taxiya-chat", viewer === "driver" ? "/driver" : "/trips");
    }
    last.current = Math.max(last.current || 0, newest?.id || 0);
  }, [query, store, language, viewer]);

  useEffect(() => {
    const first = window.setTimeout(() => void load(), 0);
    const timer = window.setInterval(() => void load(), shown ? 4000 : tripId ? 8000 : 30000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [load, shown, tripId]);

  const newestId = messages.filter((m) => !m.mine).at(-1)?.id || 0;
  useEffect(() => {
    if (!shown) return;
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    try { localStorage.setItem(store, String(newestId)); } catch { /* private mode */ }
  }, [shown, messages.length, newestId, store]);
  const unread = shown ? 0 : messages.filter((m) => !m.mine && m.id > seen).length;

  async function send(message: { kind: "text" | "quick"; body: string } | { kind: "place"; latitude: number; longitude: number }) {
    setBusy(true); setNotice("");
    try {
      const session = await getTaxiyaSession();
      const response = session ? await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token }, body: JSON.stringify({ trip_id: tripId, reservation_id: tripId ? undefined : reservationId, ...message }) }).catch(() => null) : null;
      if (!response?.ok) { setNotice(T(response?.status === 409 ? "chatClosed" : "failed")); return false; }
      await load();
      return true;
    } finally { setBusy(false); }
  }
  async function sendText() {
    const body = draft.trim();
    if (body && !busy && await send({ kind: "text", body })) setDraft("");
  }
  function sendPlace() {
    if (!navigator.geolocation) { setNotice(T("noGps")); return; }
    setBusy(true); setNotice("");
    navigator.geolocation.getCurrentPosition(
      (p) => void send({ kind: "place", latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => { setBusy(false); setNotice(T("noGps")); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
    );
  }
  const words = (m: Message) => m.kind === "quick" ? quickText(language, m.body || "") : m.kind === "place" ? "📍 " + T("place") : m.body || "";
  const latest = messages.at(-1);

  return (
    <div aria-live="off" className="mt-3 rounded-2xl border-2 border-[#EEF0F3] bg-white text-[#14151A]">
      <button type="button" aria-expanded={shown} onClick={() => { setSeen(newestId); setShown(!shown); }} className="flex min-h-[60px] w-full items-center gap-3 px-4 py-3 text-left">
        <span aria-hidden="true" className="text-2xl">💬</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-extrabold">{T(viewer === "driver" ? "chatPassenger" : "chatDriver")}</span>
          {!shown && latest && <span className={"block truncate text-[15px] " + (unread ? "font-bold" : "text-[#5B5F6B]")}>{words(latest)}</span>}
        </span>
        {unread > 0 && <span className="grid h-7 min-w-7 place-items-center rounded-full bg-[#E2001A] px-2 text-[14px] font-black text-white">{unread}</span>}
        <span aria-hidden="true" className="text-xl font-black">{shown ? "−" : "+"}</span>
      </button>
      {shown && <div className="border-t border-[#EEF0F3] p-3">
        <div ref={list} role="log" className="max-h-[38vh] space-y-2 overflow-y-auto">
          {messages.length === 0 && <p className="p-2 text-[15px] text-[#5B5F6B]">{T("chatEmpty")}</p>}
          {messages.map((m) => <div key={m.id} className={"flex " + (m.mine ? "justify-end" : "justify-start")}>
            <div className={"max-w-[85%] rounded-2xl px-3.5 py-2 text-[16px] leading-snug " + (m.mine ? "bg-[#FFCC00]" : "bg-[#F1F2F5]")}>
              {m.kind === "place" && m.latitude != null && m.longitude != null
                ? <a href={"https://www.google.com/maps?q=" + m.latitude + "," + m.longitude} target="_blank" rel="noopener noreferrer" className="inline-block py-1.5 font-bold underline underline-offset-4">{words(m)}</a>
                : <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{words(m)}</span>}
              <span className="mt-0.5 block text-right text-[12px] text-[#5B5F6B]">{new Date(m.created_at).toLocaleTimeString(TAXIYA_LOCALES[language], { hour: "2-digit", minute: "2-digit" })}</span>
            </div>
          </div>)}
        </div>
        {isOpen ? <>
          <div className="mt-3 flex flex-wrap gap-2">
            {PHRASES[viewer].map((code) => <button key={code} type="button" disabled={busy} onClick={() => void send({ kind: "quick", body: code })} className="min-h-[44px] rounded-full border-2 border-[#EEF0F3] px-3.5 text-[15px] font-bold disabled:opacity-50">{quickText(language, code)}</button>)}
            <button type="button" disabled={busy} onClick={sendPlace} className="min-h-[44px] rounded-full bg-[#14151A] px-3.5 text-[15px] font-bold text-white disabled:opacity-50">📍 {T("sendPlace")}</button>
          </div>
          <div className="mt-3 flex gap-2">
            <input value={draft} maxLength={500} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void sendText(); } }} placeholder={T("chatPh")} aria-label={T("chatPh")} className="min-h-[52px] min-w-0 flex-1 rounded-xl border-2 border-[#EEF0F3] px-3 text-[16px]" />
            <button type="button" disabled={busy || !draft.trim()} onClick={() => void sendText()} aria-label={T("send")} className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-xl bg-[#E2001A] text-2xl font-black text-white disabled:opacity-40">➤</button>
          </div>
        </> : <p className="mt-3 text-[15px] font-semibold text-[#5B5F6B]">{T("chatClosed")}</p>}
        {notice && <p role="alert" className="mt-2 text-[15px] font-bold text-[#B8000F]">{notice}</p>}
      </div>}
    </div>
  );
}
