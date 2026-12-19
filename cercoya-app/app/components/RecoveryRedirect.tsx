"use client";

import { useEffect } from "react";

// A password-reset email can land on any page (for example the home page, when the return address was
// not accepted). If the address carries a recovery token, move it to the page where the new password is set.
export default function RecoveryRedirect() {
  useEffect(() => {
    try {
      const hash = window.location.hash || "";
      if (hash.includes("type=recovery") && window.location.pathname !== "/reset-password") {
        window.location.replace("/reset-password" + hash);
      }
    } catch { /* nothing to do */ }
  }, []);
  return null;
}
