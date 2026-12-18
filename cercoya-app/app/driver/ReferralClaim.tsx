"use client";

import { useEffect } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

// A driver who signed up through a colleague's link (/register?ref=CODE) is linked to that
// colleague once, the first time they open the driver dashboard. Nothing is shown.
export const REFERRAL_STORAGE_KEY = "taxiya_referral_code";

export default function ReferralClaim() {
  useEffect(() => {
    let code: string | null = null;
    try { code = window.localStorage.getItem(REFERRAL_STORAGE_KEY); } catch { return; }
    if (!code || !/^[A-Z0-9]{8}$/.test(code)) return;
    void (async () => {
      const session = await getTaxiyaSession();
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!session?.access_token || !url || !key) return;
      const response = await fetch(url + "/rest/v1/rpc/claim_referral", {
        method: "POST",
        headers: { apikey: key, Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ p_code: code }),
      }).catch(() => null);
      if (response && response.status < 500) {
        try { window.localStorage.removeItem(REFERRAL_STORAGE_KEY); } catch { /* ignore */ }
      }
    })();
  }, []);
  return null;
}
