"use client";

import { getTaxiyaSession } from "@/lib/taxiya-session";
import { type TaxiyaLanguage } from "@/lib/use-taxiya-language";
import { useEffect, useState, type FormEvent } from "react";

const copy = {
  es: { title: "Eliminar mi cuenta", text: "Puedes solicitar la eliminación de tu cuenta y tus datos personales. La administración la completa en un máximo de 30 días. Los registros de pagos se conservan sin datos personales, como exige la ley.", word: "ELIMINAR", prompt: "Para confirmar, escribe", button: "Solicitar eliminación", busy: "Enviando…", done: "Solicitud registrada. Tu cuenta se eliminará en un máximo de 30 días.", pending: "Ya hay una solicitud de eliminación en curso.", error: "No se pudo registrar la solicitud.", active: "Tienes un viaje en curso. Termínalo o cancélalo antes de eliminar tu cuenta." },
  en: { title: "Delete my account", text: "You can request deletion of your account and personal data. The administration completes it within 30 days. Payment records are kept without personal data, as the law requires.", word: "DELETE", prompt: "To confirm, type", button: "Request deletion", busy: "Sending…", done: "Request registered. Your account will be deleted within 30 days.", pending: "A deletion request is already in progress.", error: "Could not register the request.", active: "You have a ride in progress. Finish or cancel it before deleting your account." },
  ru: { title: "Удалить мой аккаунт", text: "Вы можете запросить удаление аккаунта и личных данных. Администрация выполнит это не позднее чем через 30 дней. Записи о платежах хранятся без личных данных, как требует закон.", word: "УДАЛИТЬ", prompt: "Для подтверждения введите", button: "Запросить удаление", busy: "Отправка…", done: "Запрос принят. Аккаунт будет удалён в течение 30 дней.", pending: "Запрос на удаление уже обрабатывается.", error: "Не удалось отправить запрос.", active: "У вас есть поездка в процессе. Завершите или отмените её перед удалением аккаунта." },
  fr: { title: "Supprimer mon compte", text: "Vous pouvez demander la suppression de votre compte et de vos données personnelles. L’administration la réalise sous 30 jours. Les traces de paiement sont conservées sans données personnelles, comme l’exige la loi.", word: "SUPPRIMER", prompt: "Pour confirmer, saisissez", button: "Demander la suppression", busy: "Envoi…", done: "Demande enregistrée. Votre compte sera supprimé sous 30 jours.", pending: "Une demande de suppression est déjà en cours.", error: "Impossible d’enregistrer la demande.", active: "Vous avez un trajet en cours. Terminez-le ou annulez-le avant de supprimer votre compte." }, de: {"title":"Mein Konto löschen","text":"Du kannst die Löschung deines Kontos und deiner persönlichen Daten beantragen. Die Verwaltung erledigt das innerhalb von 30 Tagen. Zahlungsdaten werden ohne persönliche Daten aufbewahrt, wie es das Gesetz verlangt.","word":"LÖSCHEN","prompt":"Zur Bestätigung tippe","button":"Löschung beantragen","busy":"Wird gesendet…","done":"Antrag registriert. Dein Konto wird innerhalb von 30 Tagen gelöscht.","pending":"Ein Löschantrag läuft bereits.","error":"Der Antrag konnte nicht registriert werden.","active":"Du hast eine laufende Fahrt. Beende oder storniere sie, bevor du dein Konto löschst."}, it: {"title":"Elimina il mio account","text":"Puoi richiedere l'eliminazione del tuo account e dei tuoi dati personali. L'amministrazione la completa entro 30 giorni. I dati dei pagamenti vengono conservati senza dati personali, come richiede la legge.","word":"ELIMINA","prompt":"Per confermare, scrivi","button":"Richiedi eliminazione","busy":"Invio…","done":"Richiesta registrata. Il tuo account sarà eliminato entro 30 giorni.","pending":"Una richiesta di eliminazione è già in corso.","error":"Impossibile registrare la richiesta.","active":"Hai una corsa in corso. Terminala o annullala prima di eliminare l'account."}, zh: {"title":"删除我的账户","text":"你可以申请删除账户和个人数据，管理员将在 30 天内完成。根据法律要求，付款记录将在去除个人数据后保留。","word":"删除","prompt":"请输入以下文字确认：","button":"申请删除","busy":"正在发送…","done":"申请已登记，你的账户将在 30 天内删除。","pending":"已有删除申请正在处理中。","error":"无法登记申请。","active":"你有进行中的行程，请先完成或取消后再删除账户。"}, nl: { title: "Mijn account verwijderen", text: "Je kunt vragen om je account en persoonsgegevens te verwijderen. De administratie doet dit binnen 30 dagen. Betaalgegevens worden zonder persoonsgegevens bewaard, zoals de wet vereist.", word: "VERWIJDEREN", prompt: "Typ ter bevestiging", button: "Verwijdering aanvragen", busy: "Versturen…", done: "Aanvraag geregistreerd. Je account wordt binnen 30 dagen verwijderd.", pending: "Er loopt al een verwijderingsaanvraag.", error: "De aanvraag kon niet worden geregistreerd.", active: "Je hebt een rit bezig. Rond die af of annuleer hem voordat je je account verwijdert." }, no: { title: "Slett kontoen min", text: "Du kan be om sletting av kontoen og personopplysningene dine. Administrasjonen gjør det innen 30 dager. Betalingsdata beholdes uten personopplysninger, slik loven krever.", word: "SLETT", prompt: "For å bekrefte, skriv", button: "Be om sletting", busy: "Sender…", done: "Forespørselen er registrert. Kontoen slettes innen 30 dager.", pending: "En forespørsel om sletting er allerede i gang.", error: "Forespørselen kunne ikke registreres.", active: "Du har en pågående tur. Fullfør eller avbestill den før du sletter kontoen." },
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
      <h2 className="text-lg font-black text-[#E2001A]">{t.title}</h2>
      <p className="mt-2 text-sm leading-6 text-[#756B6B]">{t.text}</p>
      {pending ? <p role="status" className="mt-4 rounded-xl bg-[#FFF1D6] p-3 text-sm">{t.pending}</p> : (
        <form onSubmit={submit} className="mt-4 grid gap-3">
          <label className="text-sm font-bold">{t.prompt} <span className="font-mono">{t.word}</span>
            <input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" className="mt-2 w-full rounded-xl border border-[#E5E5E5] px-4 py-3 text-sm" />
          </label>
          <button disabled={busy || typed.trim().toUpperCase() !== t.word} className="rounded-xl border border-[#E2001A] px-5 py-3 text-sm font-extrabold text-[#E2001A] disabled:opacity-50">{busy ? t.busy : t.button}</button>
        </form>
      )}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </section>
  );
}
