"use client";

import { useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";
import { SUSPENDED_TEXT, describeDocumentAlerts, hasActiveDocumentSuspension, type AlertRow, type SuspensionRow } from "@/lib/document-status";

function todayInSpain() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value || "";
  return get("year") + "-" + get("month") + "-" + get("day");
}

// Tells the driver which documents are about to expire or have expired, and whether the account is paused.
export default function DocumentStatusBanner() {
  const [language] = useTaxiyaLanguage();
  const [lines, setLines] = useState<string[]>([]);
  const [suspended, setSuspended] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const session = await getTaxiyaSession();
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!session || !url || !key) return;
      const headers = { apikey: key, Authorization: "Bearer " + session.access_token };
      try {
        const [alertsResponse, suspensionsResponse] = await Promise.all([
          fetch(url + "/rest/v1/driver_document_alerts?select=alert_type,expires_on,document_id,documents(id,document_type)&resolved_at=is.null&order=created_at.desc&limit=50", { headers, cache: "no-store" }),
          fetch(url + "/rest/v1/driver_suspensions?select=reason,lifted_at,ends_at&lifted_at=is.null&limit=20", { headers, cache: "no-store" }),
        ]);
        const alerts = alertsResponse.ok ? await alertsResponse.json() as AlertRow[] : [];
        const suspensions = suspensionsResponse.ok ? await suspensionsResponse.json() as SuspensionRow[] : [];
        if (!active) return;
        setLines(describeDocumentAlerts(alerts, todayInSpain(), language));
        setSuspended(hasActiveDocumentSuspension(suspensions, Date.now()));
      } catch { /* the banner is optional */ }
    })();
    return () => { active = false; };
  }, [language]);

  if (lines.length === 0 && !suspended) return null;
  return (
    <section aria-live="polite" className="mb-5 grid gap-2">
      {suspended ? <p role="alert" className="rounded-2xl border border-[#AA151B] bg-[#FDECEC] p-4 text-sm font-semibold text-[#7A0F14]">{SUSPENDED_TEXT[language]}</p> : null}
      {lines.map((line) => <p key={line} className="rounded-2xl border border-[#F1BF00] bg-[#FFF7D6] p-4 text-sm font-semibold text-[#28191A]">{line}</p>)}
    </section>
  );
}
