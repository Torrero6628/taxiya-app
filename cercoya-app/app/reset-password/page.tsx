"use client";

import TaxiyaShell from "../components/TaxiyaShell";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

const copy = {
  es: { title:"Elige una nueva contraseña", password:"Nueva contraseña (mínimo 8 caracteres)", confirm:"Repetir contraseña", submit:"Guardar contraseña", missing:"La contraseña debe tener al menos 8 caracteres.", mismatch:"Las contraseñas no coinciden.", invalid:"El enlace no es válido o ha caducado. Solicita uno nuevo.", success:"Tu contraseña se ha actualizado. Ya puedes iniciar sesión.", error:"No se pudo actualizar la contraseña. Solicita un nuevo enlace.", login:"Ir a iniciar sesión" },
  en: { title:"Choose a new password", password:"New password (at least 8 characters)", confirm:"Confirm password", submit:"Save password", missing:"Your password must be at least 8 characters.", mismatch:"The passwords do not match.", invalid:"This link is invalid or has expired. Request a new one.", success:"Your password has been updated. You can now sign in.", error:"Could not update the password. Request a new link.", login:"Go to sign in" },
  ru: { title:"Придумай новый пароль", password:"Новый пароль (минимум 8 символов)", confirm:"Повтори пароль", submit:"Сохранить пароль", missing:"Пароль должен содержать минимум 8 символов.", mismatch:"Пароли не совпадают.", invalid:"Ссылка недействительна или устарела. Запроси новую.", success:"Пароль обновлён. Теперь можно войти в аккаунт.", error:"Не удалось обновить пароль. Запроси новую ссылку.", login:"Перейти ко входу" },
  fr: { title:"Choisissez un nouveau mot de passe", password:"Nouveau mot de passe (8 caractères minimum)", confirm:"Confirmer le mot de passe", submit:"Enregistrer le mot de passe", missing:"Le mot de passe doit contenir au moins 8 caractères.", mismatch:"Les mots de passe ne correspondent pas.", invalid:"Ce lien est invalide ou expiré. Demandez-en un nouveau.", success:"Votre mot de passe a été mis à jour. Vous pouvez vous connecter.", error:"Impossible de modifier le mot de passe. Demandez un nouveau lien.", login:"Aller à la connexion" }, de: {"title":"Neues Passwort wählen","password":"Neues Passwort (mindestens 8 Zeichen)","confirm":"Passwort wiederholen","submit":"Passwort speichern","missing":"Dein Passwort muss mindestens 8 Zeichen haben.","mismatch":"Die Passwörter stimmen nicht überein.","invalid":"Dieser Link ist ungültig oder abgelaufen. Fordere einen neuen an.","success":"Dein Passwort wurde aktualisiert. Du kannst dich jetzt anmelden.","error":"Das Passwort konnte nicht aktualisiert werden. Fordere einen neuen Link an.","login":"Zur Anmeldung"}, it: {"title":"Scegli una nuova password","password":"Nuova password (almeno 8 caratteri)","confirm":"Ripeti la password","submit":"Salva password","missing":"La password deve avere almeno 8 caratteri.","mismatch":"Le password non coincidono.","invalid":"Questo link non è valido o è scaduto. Richiedine uno nuovo.","success":"La password è stata aggiornata. Ora puoi accedere.","error":"Impossibile aggiornare la password. Richiedi un nuovo link.","login":"Vai all'accesso"}, zh: {"title":"设置新密码","password":"新密码（至少 8 位）","confirm":"确认密码","submit":"保存密码","missing":"密码至少需要 8 位。","mismatch":"两次输入的密码不一致。","invalid":"此链接无效或已过期，请重新申请。","success":"密码已更新，现在可以登录了。","error":"无法更新密码，请重新申请链接。","login":"去登录"}, nl: { title:"Kies een nieuw wachtwoord", password:"Nieuw wachtwoord (minstens 8 tekens)", confirm:"Wachtwoord bevestigen", submit:"Wachtwoord opslaan", missing:"Je wachtwoord moet minstens 8 tekens hebben.", mismatch:"De wachtwoorden zijn niet gelijk.", invalid:"Deze link is ongeldig of verlopen. Vraag een nieuwe aan.", success:"Je wachtwoord is bijgewerkt. Je kunt nu inloggen.", error:"Het wachtwoord kon niet worden bijgewerkt. Vraag een nieuwe link aan.", login:"Naar inloggen" }, no: { title:"Velg nytt passord", password:"Nytt passord (minst 8 tegn)", confirm:"Bekreft passordet", submit:"Lagre passordet", missing:"Passordet må ha minst 8 tegn.", mismatch:"Passordene er ikke like.", invalid:"Lenken er ugyldig eller utløpt. Be om en ny.", success:"Passordet er oppdatert. Du kan logge inn nå.", error:"Passordet kunne ikke oppdateres. Be om en ny lenke.", login:"Gå til innlogging" },
} as const;

export default function ResetPasswordPage() {
  const [language] = useTaxiyaLanguage();
  const [accessToken, setAccessToken] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const t = copy[language];

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const token = params.get("access_token") || "";
    const type = params.get("type");
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, "", window.location.pathname);
      if (type === "recovery" && token) setAccessToken(token);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []); // Once only: the address is cleaned after reading, a second run would lose the key.

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || complete) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get("password") || "");
    const confirmation = String(data.get("confirmation") || "");
    if (password.length < 8) { setMessage(t.missing); return; }
    if (password !== confirmation) { setMessage(t.mismatch); return; }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key || !accessToken) { setMessage(t.invalid); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(url + "/auth/v1/user", {
        method:"PUT",
        headers:{"Content-Type":"application/json", apikey:key, Authorization:"Bearer " + accessToken},
        body:JSON.stringify({password}),
        cache:"no-store",
      });
      if (!response.ok) throw new Error(t.error);
      setComplete(true);
      setMessage(t.success);
    } catch { setMessage(t.error); }
    finally { setBusy(false); }
  }

  const field = "w-full rounded-2xl border-2 border-[#E3E5EA] bg-white px-4 py-4 text-[17px] font-semibold outline-none";
  return <TaxiyaShell><section className="mx-auto max-w-md rounded-[2rem] border border-[#E5E5E5] bg-white p-7 shadow-[0_24px_70px_-35px_rgba(184,0,15,0.16)] sm:p-9">
    <p className="mt-7 text-xs font-extrabold uppercase tracking-[0.16em] text-[#E2001A]">TAXIYA · España</p>
    <h1 className="mt-3 text-3xl font-black tracking-tight">{t.title}</h1>
    {complete ? <p role="status" className="mt-6 rounded-xl bg-[#FFF8DC] p-4 text-sm leading-6 text-[#B8000F]">{message}</p> : accessToken ? <form onSubmit={submit} className="mt-7 space-y-4">
      <label className="block text-sm font-bold">{t.password}<input className={field + " mt-2"} name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      <label className="block text-sm font-bold">{t.confirm}<input className={field + " mt-2"} name="confirmation" type="password" autoComplete="new-password" minLength={8} required /></label>
      <button disabled={busy} type="submit" className="w-full ty-btn ty-btn-primary text-[17px]">{busy ? "…" : t.submit}</button>
      {message && <p role="status" className="rounded-xl bg-[#FFF8DC] p-4 text-sm leading-6 text-[#B8000F]">{message}</p>}
    </form> : <p role="status" className="mt-6 rounded-xl bg-[#FFF8DC] p-4 text-sm leading-6 text-[#B8000F]">{message || t.invalid}</p>}
    <Link href="/login" className="mt-6 inline-block text-sm font-bold text-[#E2001A] hover:underline">← {t.login}</Link>
  </section></TaxiyaShell>;
}
