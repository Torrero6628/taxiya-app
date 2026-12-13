"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

const copy = {
  es: { title:"Recuperar contraseña", email:"Correo electrónico", submit:"Enviar enlace", back:"Volver al inicio de sesión", missing:"Introduce tu correo electrónico.", sent:"Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.", error:"No se pudo enviar la solicitud. Inténtalo más tarde.", config:"El servicio de recuperación no está disponible ahora." },
  en: { title:"Reset your password", email:"Email address", submit:"Send reset link", back:"Back to sign in", missing:"Enter your email address.", sent:"If an account exists for this email, you will receive a password reset link.", error:"Could not send the request. Please try again later.", config:"Password recovery is not available right now." },
  ru: { title:"Восстановить пароль", email:"Электронная почта", submit:"Отправить ссылку", back:"Вернуться ко входу", missing:"Введи адрес электронной почты.", sent:"Если аккаунт с таким адресом существует, на почту придёт ссылка для сброса пароля.", error:"Не удалось отправить запрос. Попробуй позже.", config:"Восстановление пароля сейчас недоступно." },
  fr: { title:"Réinitialiser le mot de passe", email:"Adresse e-mail", submit:"Envoyer le lien", back:"Retour à la connexion", missing:"Saisissez votre adresse e-mail.", sent:"Si un compte existe pour cette adresse, vous recevrez un lien de réinitialisation.", error:"Impossible d’envoyer la demande. Réessayez plus tard.", config:"La récupération du mot de passe est indisponible pour le moment." },
} as const;

export default function ForgotPasswordPage() {
  const [language] = useTaxiyaLanguage();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const t = copy[language];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = String(new FormData(event.currentTarget).get("email") || "").trim();
    if (!email) { setMessage(t.missing); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) { setMessage(t.config); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url + "/auth/v1/recover", {
        method:"POST",
        headers:{"Content-Type":"application/json", apikey:key},
        body:JSON.stringify({email, redirect_to:window.location.origin + "/reset-password"}),
        cache:"no-store",
      });
      if (!response.ok) throw new Error(t.error);
      setMessage(t.sent);
    } catch {
      setMessage(t.error);
    } finally { setBusy(false); }
  }

  const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-4 py-3.5 text-sm outline-none transition focus:border-[#AA151B] focus:ring-4 focus:ring-[#AA151B]/10";
  return <main className="min-h-screen bg-white px-5 py-10 text-[#28191A] sm:py-16"><section className="mx-auto max-w-md rounded-[2rem] border border-[#E5E5E5] bg-white p-7 shadow-[0_24px_70px_-35px_rgba(135,15,22,0.16)] sm:p-9">
    <Link href="/" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA</Link>
    <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.16em] text-[#AA151B]">TAXIYA · España</p>
    <h1 className="mt-3 text-3xl font-black tracking-tight">{t.title}</h1>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-bold">{t.email}<input className={field + " mt-2"} name="email" type="email" autoComplete="email" required /></label>
      <button disabled={busy} type="submit" className="w-full rounded-xl bg-[#AA151B] px-5 py-4 font-extrabold text-white transition hover:bg-[#870F16] disabled:opacity-60">{busy ? "…" : t.submit}</button>
      {message && <p role="status" className="rounded-xl bg-[#FFF8DC] p-4 text-sm leading-6 text-[#870F16]">{message}</p>}
    </form>
    <Link href="/login" className="mt-6 inline-block text-sm font-bold text-[#AA151B] hover:underline">← {t.back}</Link>
  </section></main>;
}
