"use client";

import { useRef, useState } from "react";
import { prepareUpload } from "@/lib/driver-documents";
import { rideText } from "@/lib/ride-text";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import type { TaxiyaLanguage } from "@/lib/use-taxiya-language";

/** The passenger notes the taximeter amount and photographs it. The photo may be missing only when the passenger says so. */
export default function FareCheck({ tripId, riding, saved, language, onSaved }: { tripId: string; riding: boolean; saved: boolean; language: TaxiyaLanguage; onSaved: () => void }) {
  const [amount, setAmount] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const T = (key: Parameters<typeof rideText>[1]) => rideText(language, key);

  async function save(withoutPhoto: boolean) {
    const cents = Math.round(Number(amount.replace(",", ".").trim()) * 100);
    if (!Number.isFinite(cents) || cents < 100 || cents > 100000) { setNotice(T("fareBad")); return; }
    if (!photo && !withoutPhoto) { setNotice(T("fareNeedPhoto")); return; }
    setBusy(true); setNotice("");
    try {
      const form = new FormData();
      form.set("trip_id", tripId); form.set("amount_cents", String(cents));
      if (photo) form.set("photo", await prepareUpload(photo));
      const session = await getTaxiyaSession();
      const response = session ? await fetch("/api/trips/fare-check", { method: "POST", headers: { Authorization: "Bearer " + session.access_token }, body: form }).catch(() => null) : null;
      if (response?.ok) onSaved(); else setNotice(T("failed"));
    } finally { setBusy(false); }
  }

  if (saved) return <p className="mt-3 rounded-2xl bg-white p-4 text-[16px] font-extrabold text-[#138A36]">✓ {T("fareSaved")}</p>;
  return (
    <div aria-live="off" className="mt-3 rounded-2xl border-2 border-[#E2001A] bg-white p-4 text-[#14151A]">
      <h3 className="text-[19px] font-black">🚕 {T("fareTitle")}</h3>
      <p className="mt-1 text-[16px] leading-snug">{T(riding ? "fareWhile" : "fareAfter")}</p>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => { setPhoto(e.target.files?.[0] || null); setNotice(""); }} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={"mt-3 min-h-[56px] w-full rounded-2xl border-2 px-3 text-[17px] font-extrabold " + (photo ? "border-[#138A36] text-[#138A36]" : "border-[#14151A]")}>{photo ? "✓ " + T("farePhotoDone") : "📷 " + T("farePhoto")}</button>
      <label className="mt-3 block text-[15px] font-bold">{T("fareAmount")}
        <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0,00" className="mt-1 block min-h-[56px] w-full rounded-2xl border-2 border-[#EEF0F3] px-4 text-[22px] font-black" />
      </label>
      {notice && <p role="alert" className="mt-2 text-[15px] font-bold text-[#B8000F]">{notice}</p>}
      <button type="button" disabled={busy} onClick={() => void save(false)} className="ty-btn ty-btn-red mt-3 w-full !min-h-[56px] text-[18px]">{T(busy ? "sending" : "send")}</button>
      {!riding && !photo && <button type="button" disabled={busy} onClick={() => void save(true)} className="mt-2 min-h-[48px] w-full text-[15px] font-bold text-[#5B5F6B] underline underline-offset-4">{T("fareNoPhoto")}</button>}
    </div>
  );
}
