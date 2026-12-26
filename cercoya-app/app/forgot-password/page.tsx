"use client";

import TaxiyaShell from "../components/TaxiyaShell";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

const copy = {
  es: { title:"Recuperar contraseña", email:"Correo electrónico", submit:"Enviar enlace", back:"Volver al inicio de sesión", missing:"Introduce tu correo electrónico.", sent:"Si existe una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.", error:"No se pudo enviar la solicitud. Inténtalo más tarde.", config:"El servicio de recuperación no está disponible ahora." },
  en: { title:"Reset your password", email:"Email address", submit:"Send reset link", back:"Back to sign in", missing:"Enter your email address.", sent:"If an account exists for this email, you will receive a password reset link.", error:"Could not send the request. Please try again later.", config:"Password recovery is not available right now." },
  ru: { title:"Восстановить пароль", email:"Электронная почта", submit:"Отправить ссылку", back:"Вернуться ко входу", missing:"Введи адрес электронной почты.", sent:"Если аккаунт с таким адресом существует, на почту придёт ссылка для сброса пароля.", error:"Не удалось отправить запрос. Попробуй позже.", config:"Восстановление пароля сейчас недоступно." },
  fr: { title:"Réinitialiser le mot de passe", email:"Adresse e-mail", submit:"Envoyer le lien", back:"Retour à la connexion", missing:"Saisissez votre adresse e-mail.", sent:"Si un compte existe pour cette adresse, vous recevrez un lien de réinitialisation.", error:"Impossible d’envoyer la demande. Réessayez plus tard.", config:"La récupération du mot de passe est indisponible pour le moment." }, de: {"title":"Passwort zurücksetzen","email":"E-Mail-Adresse","submit":"Link senden","back":"Zurück zur Anmeldung","missing":"Gib deine E-Mail-Adresse ein.","sent":"Wenn ein Konto mit dieser E-Mail existiert, erhältst du einen Link zum Zurücksetzen.","error":"Die Anfrage konnte nicht gesendet werden. Bitte versuche es später erneut.","config":"Die Passwortwiederherstellung ist gerade nicht verfügbar."}, it: {"title":"Recupera la password","email":"Indirizzo e-mail","submit":"Invia link","back":"Torna all'accesso","missing":"Inserisci il tuo indirizzo e-mail.","sent":"Se esiste un account con questa e-mail, riceverai un link per reimpostare la password.","error":"Impossibile inviare la richiesta. Riprova più tardi.","config":"Il recupero della password non è disponibile al momento."}, zh: {"title":"重置密码","email":"电子邮箱","submit":"发送重置链接","back":"返回登录","missing":"请输入你的电子邮箱。","sent":"如果该邮箱已注册账户，你将收到重置密码的链接。","error":"请求发送失败，请稍后重试。","config":"密码找回功能暂不可用。"}, nl: { title:"Wachtwoord herstellen", email:"E-mailadres", submit:"Herstellink versturen", back:"Terug naar inloggen", missing:"Vul je e-mailadres in.", sent:"Als er een account met dit e-mailadres bestaat, krijg je een link om je wachtwoord te herstellen.", error:"De aanvraag is niet verstuurd. Probeer het later opnieuw.", config:"Wachtwoordherstel is nu niet beschikbaar." }, no: { title:"Tilbakestill passordet", email:"E-postadresse", submit:"Send lenke", back:"Tilbake til innlogging", missing:"Skriv inn e-postadressen din.", sent:"Hvis det finnes en konto med denne e-posten, får du en lenke for å tilbakestille passordet.", error:"Forespørselen ble ikke sendt. Prøv igjen senere.", config:"Gjenoppretting av passord er ikke tilgjengelig nå." },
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
      // Supabase reads the return address from the query string, not from the body.
      const back = encodeURIComponent(window.location.origin + "/reset-password");
      const response = await fetch(url + "/auth/v1/recover?redirect_to=" + back, {
        method:"POST",
        headers:{"Content-Type":"application/json", apikey:key},
        body:JSON.stringify({email}),
        cache:"no-store",
      });
      if (!response.ok) throw new Error(t.error);
      setMessage(t.sent);
    } catch {
      setMessage(t.error);
    } finally { setBusy(false); }
  }

  const field = "w-full rounded-2xl border-2 border-[#E3E5EA] bg-white px-4 py-4 text-[17px] font-semibold outline-none";
  return <TaxiyaShell><section className="mx-auto max-w-md rounded-[2rem] border border-[#E5E5E5] bg-white p-7 shadow-[0_24px_70px_-35px_rgba(184,0,15,0.16)] sm:p-9">
    <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.16em] text-[#E2001A]">TAXIYA · España</p>
    <h1 className="mt-3 text-3xl font-black tracking-tight">{t.title}</h1>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-bold">{t.email}<input className={field + " mt-2"} name="email" type="email" autoComplete="email" required /></label>
      <button disabled={busy} type="submit" className="w-full ty-btn ty-btn-primary text-[17px]">{busy ? "…" : t.submit}</button>
      {message && <p role="status" className="rounded-xl bg-[#FFF8DC] p-4 text-sm leading-6 text-[#B8000F]">{message}</p>}
    </form>
    <Link href="/login" className="mt-6 inline-block text-sm font-bold text-[#E2001A] hover:underline">← {t.back}</Link>
  </section></TaxiyaShell>;
}
