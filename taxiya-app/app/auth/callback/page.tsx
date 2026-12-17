"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Confirmando tu correo y preparando tu sesión segura…");

  useEffect(() => {
    let active = true;
    void (async () => {
      const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const accessToken = params.get("access_token") || "";
      const refreshToken = params.get("refresh_token") || "";
      const authError = params.get("error_description") || params.get("error");
      const role = new URLSearchParams(window.location.search).get("role") === "driver" ? "driver" : "passenger";
      window.history.replaceState({}, document.title, window.location.pathname + window.location.search);

      if (authError) {
        if (active) setMessage(decodeURIComponent(authError.replace(/\+/g, " ")));
        return;
      }
      if (!accessToken || !refreshToken) {
        if (active) setMessage("El enlace de confirmación no contiene una sesión válida. Solicita un nuevo correo de confirmación.");
        return;
      }
      try {
        const response = await fetch("/api/auth/session", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ access_token: accessToken, refresh_token: refreshToken, expires_in: 3600 }),
          cache: "no-store",
        });
        const result = await response.json().catch(() => ({})) as { user_id?: string; error?: string };
        if (!response.ok || !result.user_id) throw new Error(result.error || "No se pudo establecer la sesión.");
        if (active) router.replace(role === "driver" ? "/driver" : "/account");
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "No se pudo completar la confirmación.");
      }
    })();
    return () => { active = false; };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-5 py-10 text-[#28191A]">
      <section className="w-full max-w-md rounded-[2rem] border border-[#E5E5E5] p-8 text-center shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)]">
        <p className="text-sm font-black tracking-[0.2em] text-[#AA151B]">TAXIYA · ESPAÑA</p>
        <h1 className="mt-4 text-2xl font-black">Confirmación de cuenta</h1>
        <p role="status" className="mt-4 text-sm leading-6 text-[#625B5B]">{message}</p>
        <Link href="/login" className="mt-7 inline-block text-sm font-bold text-[#AA151B] underline">Ir al inicio de sesión</Link>
      </section>
    </main>
  );
}
