"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import type { TaxiyaLanguage } from "@/lib/use-taxiya-language";
import { useEffect, useState, type FormEvent } from "react";

const copy = {
  es: { title: "Eliminar mi cuenta", text: "Puedes solicitar la eliminación de tu cuenta y tus datos personales. La administración la completa en un máximo de 30 días. Los registros de pagos se conservan sin datos personales, como exige la ley.", word: "ELIMINAR", prompt: "Para confirmar, escribe", button: "Solicitar eliminación", busy: "Enviando…", done: "Solicitud registrada. Tu cuenta se eliminará en un máximo de 30 días.", pending: "Ya hay una solicitud de eliminación en curso.", error: "No se pudo registrar la solicitud.", active: "Tienes un viaje en curso. Termínalo o cancélalo antes de eliminar tu cuenta." },
  en: { title: "Delete my account", text: "You can request deletion of your account and personal data. The administration completes it within 30 days. Payment records are kept without personal data, as the law requires.", word: "DELETE", prompt: "To confirm, type", button: "Request deletion", busy: "Sending…", done: "Request registered. Your account will be deleted within 30 days.", pending: "A deletion request is already in progress.", error: "Could not register the request.", active: "You have a ride in progress. Finish or cancel it before deleting your account." },
  ru: { title: "Удалить мой аккаунт", text: "Вы можете запросить удаление аккаунта и личных данных. Администрация выполнит это не позднее чем через 30 дней. Записи о платежах хранятся без личных данных, как требует закон.", word: "УДАЛИТЬ", prompt: "Для подтверждения введите", button: "Запросить удаление", busy: "Отправка…", done: "Запрос принят. Аккаунт будет удалён в течение 30 дней.", pending: "Запрос на удаление уже обрабатывается.", error: "Не удалось отправить запрос.", active: "У вас есть поездка в процессе. Завершите или отмените её перед удалением аккаунта." },
  fr: { title: "Supprimer mon compte", text: "Vous pouvez demander la suppression de votre compte et de vos données personnelles. L’administration la réalise sous 30 jours. Les traces de paiement sont conservées sans données personnelles, comme l’exige la loi.", word: "SUPPRIMER", prompt: "Pour confirmer, saisissez", button: "Demander la suppression", busy: "Envoi…", done: "Demande enregistrée. Votre compte sera supprimé sous 30 jours.", pending: "Une demande de suppression est déjà en cours.", error: "Impossible d’enregistrer la demande.", active: "Vous avez un trajet en cours. Terminez-le ou annulez-le avant de supprimer votre compte." },
} as const;

export default function DeleteAccountSection({ language }: { language: TaxiyaLanguage }) {
  const t = copy[language];
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    void getTaxiyaSession().then(async (session) => {
      if (!session || !active) return;
      try {
        const response = await fetch("/api/account/delete-request", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { pending?: unknown };
        if (active && result.pending) setPending(true);
      } catch { /* the form still works without this check */ }
    });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (typed.trim().toUpperCase() !== t.word || busy) return;
    setBusy(true); setMessage("");
    try {
      const session = await getTaxiyaSession();
      if (!session) throw new Error(t.error);
      const response = await fetch("/api/account/delete-request", {
        method: "POST", headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }), cache: "no-store",
      });
      const result = await response.json().catch(() => ({})) as { code?: string; already_requested?: boolean };
      if (response.status === 409 && result.code === "ACTIVE_TRIP") { setMessage(t.active); return; }
      if (!response.ok) { setMessage(t.error); return; }
      setPending(true); setTyped("");
      setMessage(result.already_requested ? t.pending : t.done);
    } catch { setMessage(t.error); }
    finally { setBusy(false); }
  }

  return (
    <section className="mt-8 rounded-3xl border border-[#E5C5C5] bg-white p-6">
      <h2 className="text-lg font-black text-[#AA151B]">{t.title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#756B6B]">{t.text}</p>
      {pending ? <p role="status" className="mt-4 rounded-xl bg-[#FFF1D6] p-3 text-sm">{t.pending}</p> : (
        <form onSubmit={submit} className="mt-4 grid gap-3">
          <label className="text-sm font-bold">{t.prompt} <span className="font-mono">{t.word}</span>
            <input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" className="mt-2 w-full rounded-xl border border-[#E5E5E5] px-4 py-3 text-sm" />
          </label>
          <button disabled={busy || typed.trim().toUpperCase() !== t.word} className="rounded-xl border border-[#AA151B] px-5 py-3 text-sm font-extrabold text-[#AA151B] disabled:opacity-50">{busy ? t.busy : t.button}</button>
        </form>
      )}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
