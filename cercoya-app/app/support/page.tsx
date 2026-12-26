"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { TAXIYA_LOCALES, type TaxiyaLanguage, useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type RequestRow = {
  id: string;
  category: "question" | "complaint" | "suggestion" | "technical";
  subject: string;
  message: string;
  status: "pending" | "in_review" | "resolved" | "closed";
  admin_response: string | null;
  created_at: string;
};

const copy = {
  es: { title:"Contactar con administración", subtitle:"Envía preguntas, quejas o sugerencias al equipo TAXIYA.", login:"Inicia sesión para enviar y consultar tus mensajes.", signIn:"Iniciar sesión", category:"Motivo", categories:{question:"Consulta",complaint:"Queja",suggestion:"Sugerencia",technical:"Problema técnico"}, subject:"Asunto", message:"Describe tu mensaje", send:"Enviar mensaje", sending:"Enviando…", sent:"Tu mensaje se ha enviado a administración.", loadError:"No se pudieron cargar tus mensajes.", tooMany:"Has enviado demasiados mensajes. Inténtalo de nuevo más tarde.", duplicate:"Este mensaje ya se envió. Espera la respuesta de la administración.", sendError:"No se pudo enviar el mensaje. Revisa los datos e inténtalo de nuevo.", history:"Tus mensajes", empty:"Todavía no has enviado mensajes.", status:{pending:"Pendiente",in_review:"En revisión",resolved:"Resuelto",closed:"Cerrado"}, response:"Respuesta de administración", back:"Volver a TAXIYA" },
  en: { title:"Contact administration", subtitle:"Send questions, complaints or suggestions to the TAXIYA team.", login:"Sign in to send and view your messages.", signIn:"Sign in", category:"Reason", categories:{question:"Question",complaint:"Complaint",suggestion:"Suggestion",technical:"Technical issue"}, subject:"Subject", message:"Describe your message", send:"Send message", sending:"Sending…", sent:"Your message was sent to the administration team.", loadError:"Could not load your messages.", tooMany:"You have sent too many messages. Please try again later.", duplicate:"This message was already sent. Please wait for the administration reply.", sendError:"Could not send the message. Check the details and try again.", history:"Your messages", empty:"You have not sent any messages yet.", status:{pending:"Pending",in_review:"In review",resolved:"Resolved",closed:"Closed"}, response:"Administration reply", back:"Back to TAXIYA" },
  ru: { title:"Связаться с администрацией", subtitle:"Отправьте команде TAXIYA вопрос, жалобу или предложение.", login:"Войдите, чтобы отправлять сообщения и видеть ответы.", signIn:"Войти", category:"Тема обращения", categories:{question:"Вопрос",complaint:"Жалоба",suggestion:"Предложение",technical:"Техническая проблема"}, subject:"Тема", message:"Опишите обращение", send:"Отправить", sending:"Отправляем…", sent:"Обращение отправлено администрации.", loadError:"Не удалось загрузить обращения.", tooMany:"Вы отправили слишком много сообщений. Попробуйте позже.", duplicate:"Это сообщение уже отправлено. Дождитесь ответа администрации.", sendError:"Не удалось отправить обращение. Проверьте данные и повторите.", history:"Ваши обращения", empty:"Вы ещё не отправляли обращений.", status:{pending:"Ожидает",in_review:"Рассматривается",resolved:"Решено",closed:"Закрыто"}, response:"Ответ администрации", back:"Вернуться в TAXIYA" },
  fr: { title:"Contacter l’administration", subtitle:"Envoyez vos questions, réclamations ou suggestions à l’équipe TAXIYA.", login:"Connectez-vous pour envoyer et consulter vos messages.", signIn:"Se connecter", category:"Motif", categories:{question:"Question",complaint:"Réclamation",suggestion:"Suggestion",technical:"Problème technique"}, subject:"Objet", message:"Décrivez votre message", send:"Envoyer", sending:"Envoi…", sent:"Votre message a été envoyé à l’administration.", loadError:"Impossible de charger vos messages.", tooMany:"Vous avez envoyé trop de messages. Réessayez plus tard.", duplicate:"Ce message a déjà été envoyé. Attendez la réponse de l’administration.", sendError:"Impossible d’envoyer le message. Vérifiez les informations et réessayez.", history:"Vos messages", empty:"Vous n’avez pas encore envoyé de message.", status:{pending:"En attente",in_review:"En cours",resolved:"Résolu",closed:"Fermé"}, response:"Réponse de l’administration", back:"Retour à TAXIYA" }, de: {"title":"Verwaltung kontaktieren","subtitle":"Sende Fragen, Beschwerden oder Vorschläge an das TAXIYA-Team.","login":"Melde dich an, um Nachrichten zu senden und zu sehen.","signIn":"Anmelden","category":"Grund","categories":{"question":"Frage","complaint":"Beschwerde","suggestion":"Vorschlag","technical":"Technisches Problem"},"subject":"Betreff","message":"Beschreibe dein Anliegen","send":"Nachricht senden","sending":"Wird gesendet…","sent":"Deine Nachricht wurde an das Verwaltungsteam gesendet.","loadError":"Deine Nachrichten konnten nicht geladen werden.","tooMany":"Du hast zu viele Nachrichten gesendet. Bitte versuche es später erneut.","duplicate":"Diese Nachricht wurde bereits gesendet. Bitte warte auf die Antwort der Verwaltung.","sendError":"Die Nachricht konnte nicht gesendet werden. Prüfe die Angaben und versuche es erneut.","history":"Deine Nachrichten","empty":"Du hast noch keine Nachrichten gesendet.","status":{"pending":"Ausstehend","in_review":"In Bearbeitung","resolved":"Gelöst","closed":"Geschlossen"},"response":"Antwort der Verwaltung","back":"Zurück zu TAXIYA"}, it: {"title":"Contatta l'amministrazione","subtitle":"Invia domande, reclami o suggerimenti al team TAXIYA.","login":"Accedi per inviare e vedere i tuoi messaggi.","signIn":"Accedi","category":"Motivo","categories":{"question":"Domanda","complaint":"Reclamo","suggestion":"Suggerimento","technical":"Problema tecnico"},"subject":"Oggetto","message":"Descrivi il tuo messaggio","send":"Invia messaggio","sending":"Invio…","sent":"Il tuo messaggio è stato inviato all'amministrazione.","loadError":"Impossibile caricare i tuoi messaggi.","tooMany":"Hai inviato troppi messaggi. Riprova più tardi.","duplicate":"Questo messaggio è già stato inviato. Attendi la risposta dell'amministrazione.","sendError":"Impossibile inviare il messaggio. Controlla i dati e riprova.","history":"I tuoi messaggi","empty":"Non hai ancora inviato messaggi.","status":{"pending":"In attesa","in_review":"In esame","resolved":"Risolto","closed":"Chiuso"},"response":"Risposta dell'amministrazione","back":"Torna a TAXIYA"}, zh: {"title":"联系管理员","subtitle":"向 TAXIYA 团队发送问题、投诉或建议。","login":"请登录发送和查看你的消息。","signIn":"登录","category":"原因","categories":{"question":"问题","complaint":"投诉","suggestion":"建议","technical":"技术问题"},"subject":"主题","message":"请描述你的问题","send":"发送消息","sending":"正在发送…","sent":"你的消息已发送给管理团队。","loadError":"无法加载你的消息。","tooMany":"你发送的消息过多，请稍后再试。","duplicate":"此消息已发送过，请等待管理员回复。","sendError":"消息发送失败，请检查内容后重试。","history":"你的消息","empty":"你还没有发送过消息。","status":{"pending":"待处理","in_review":"处理中","resolved":"已解决","closed":"已关闭"},"response":"管理员回复","back":"返回 TAXIYA"}, nl: { title:"Contact met de administratie", subtitle:"Stuur vragen, klachten of suggesties naar het team van TAXIYA.", login:"Log in om je berichten te versturen en te bekijken.", signIn:"Inloggen", category:"Reden", categories:{question:"Vraag",complaint:"Klacht",suggestion:"Suggestie",technical:"Technisch probleem"}, subject:"Onderwerp", message:"Beschrijf je bericht", send:"Bericht versturen", sending:"Versturen…", sent:"Je bericht is naar de administratie gestuurd.", loadError:"Je berichten konden niet worden geladen.", tooMany:"Je hebt te veel berichten gestuurd. Probeer het later opnieuw.", duplicate:"Dit bericht is al verstuurd. Wacht op antwoord van de administratie.", sendError:"Het bericht is niet verstuurd. Controleer de gegevens en probeer het opnieuw.", history:"Jouw berichten", empty:"Je hebt nog geen berichten gestuurd.", status:{pending:"In afwachting",in_review:"In behandeling",resolved:"Opgelost",closed:"Gesloten"}, response:"Antwoord van de administratie", back:"Terug naar TAXIYA" }, no: { title:"Kontakt administrasjonen", subtitle:"Send spørsmål, klager eller forslag til TAXIYA-teamet.", login:"Logg inn for å sende og se meldingene dine.", signIn:"Logg inn", category:"Årsak", categories:{question:"Spørsmål",complaint:"Klage",suggestion:"Forslag",technical:"Teknisk problem"}, subject:"Emne", message:"Beskriv saken", send:"Send melding", sending:"Sender…", sent:"Meldingen er sendt til administrasjonen.", loadError:"Meldingene dine kunne ikke lastes.", tooMany:"Du har sendt for mange meldinger. Prøv igjen senere.", duplicate:"Denne meldingen er allerede sendt. Vent på svar fra administrasjonen.", sendError:"Meldingen ble ikke sendt. Sjekk opplysningene og prøv igjen.", history:"Meldingene dine", empty:"Du har ikke sendt noen meldinger ennå.", status:{pending:"Venter",in_review:"Under behandling",resolved:"Løst",closed:"Lukket"}, response:"Svar fra administrasjonen", back:"Tilbake til TAXIYA" },
} as const;

const field = "w-full rounded-xl border border-[#E5E5E5] bg-white px-4 py-3 text-sm outline-none focus:border-[#E2001A] focus:ring-4 focus:ring-[#E2001A]/10";

export default function SupportPage() {
  const [language] = useTaxiyaLanguage();
  const t = copy[language];
  const [token, setToken] = useState("");
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async (accessToken: string) => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) throw new Error(t.loadError);
    const response = await fetch(url + "/rest/v1/support_requests?select=id,category,subject,message,status,admin_response,created_at&order=created_at.desc&limit=50", {
      headers: { apikey:key, Authorization:"Bearer " + accessToken }, cache:"no-store",
    });
    if (!response.ok) throw new Error(t.loadError);
    setRows(await response.json() as RequestRow[]);
  }, [t.loadError]);

  useEffect(() => {
    let active = true;
    void getTaxiyaSession().then(async (session) => {
      if (!active) return;
      if (!session) { setLoading(false); return; }
      setToken(session.access_token);
      try { await load(session.access_token); }
      catch { if (active) setError(t.loadError); }
      finally { if (active) setLoading(false); }
    }).catch(() => { if (active) { setError(t.loadError); setLoading(false); } });
    return () => { active = false; };
  }, [load, t.loadError]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || sending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const category = String(data.get("category") || "");
    const subject = String(data.get("subject") || "").trim();
    const message = String(data.get("message") || "").trim();
    if (!["question","complaint","suggestion","technical"].includes(category) || subject.length < 3 || subject.length > 120 || message.length < 10 || message.length > 4000) {
      setError(t.sendError); return;
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) { setError(t.sendError); return; }
    setSending(true); setError(""); setNotice("");
    try {
      const response = await fetch(url + "/rest/v1/support_requests", {
        method:"POST",
        headers:{ apikey:key, Authorization:"Bearer " + token, "Content-Type":"application/json", Prefer:"return=representation" },
        body:JSON.stringify({ category, subject, message }), cache:"no-store",
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        if (detail.includes("RATE_LIMITED")) throw new Error(t.tooMany);
        if (detail.includes("DUPLICATE_REQUEST")) throw new Error(t.duplicate);
        throw new Error(t.sendError);
      }
      const created = await response.json() as RequestRow[];
      if (created[0]) setRows((current) => [created[0], ...current]);
      form.reset();
      setNotice(t.sent);
    } catch (e) { setError(e instanceof Error ? e.message : t.sendError); }
    finally { setSending(false); }
  }

  return (
    <main className="min-h-screen bg-white px-5 py-8 text-[#28191A] sm:py-14">
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-10 h-2 bg-[linear-gradient(to_right,#E2001A_0%,#E2001A_33.33%,#FFCC00_33.33%,#FFCC00_66.66%,#E2001A_66.66%,#E2001A_100%)]" />
      <div className="mx-auto max-w-3xl">
        <header className="mb-7 flex items-center justify-between gap-4">
          <Link href="/" className="text-sm font-bold text-[#E2001A]">{t.back}</Link>
        </header>
        <section className="rounded-[2rem] border border-[#E5E5E5] p-6 shadow-[0_24px_70px_-35px_rgba(184,0,15,0.16)] sm:p-9">
          <h1 className="text-3xl font-black tracking-tight">{t.title}</h1>
          <p className="mt-2 text-sm leading-6 text-[#625B5B]">{t.subtitle}</p>
          {!token && !loading && <div className="mt-6 rounded-xl bg-[#fff4e5] p-4 text-sm">{t.login} <Link className="ml-2 font-bold text-[#E2001A] underline" href="/login">{t.signIn}</Link></div>}
          {loading && <p className="mt-6 text-sm text-[#625B5B]">…</p>}
          {token && <form onSubmit={submit} className="mt-7 space-y-4">
            <label className="block text-sm font-bold">{t.category}
              <select name="category" className={field + " mt-2"} defaultValue="question">
                {(["question","complaint","suggestion","technical"] as const).map((value) => <option key={value} value={value}>{t.categories[value]}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">{t.subject}
              <input name="subject" required minLength={3} maxLength={120} className={field + " mt-2"} />
            </label>
            <label className="block text-sm font-bold">{t.message}
              <textarea name="message" required minLength={10} maxLength={4000} rows={5} className={field + " mt-2"} />
            </label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
            <button disabled={sending} className="w-full rounded-xl bg-[#E2001A] px-5 py-3.5 text-sm font-extrabold text-white disabled:opacity-60">{sending ? t.sending : t.send}</button>
          </form>}
          {token && <section className="mt-9 border-t border-[#E5E5E5] pt-7">
            <h2 className="text-xl font-black">{t.history}</h2>
            {error && !notice && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
            {!loading && rows.length === 0 && <p className="mt-4 text-sm text-[#625B5B]">{t.empty}</p>}
            <div className="mt-4 space-y-3">
              {rows.map((row) => <article key={row.id} className="rounded-2xl border border-[#E5E5E5] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold">{row.subject}</h3>
                  <span className="rounded-full bg-[#FFCC00] px-3 py-1 text-xs font-bold">{t.status[row.status]}</span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#625B5B]">{row.message}</p>
                <p className="mt-2 text-xs text-[#8A8080]">{new Date(row.created_at).toLocaleString(TAXIYA_LOCALES[language])}</p>
                {row.admin_response && <div className="mt-3 rounded-xl bg-[#F7F5F2] p-3"><p className="text-xs font-extrabold uppercase text-[#E2001A]">{t.response}</p><p className="mt-1 whitespace-pre-wrap text-sm">{row.admin_response}</p></div>}
              </article>)}
            </div>
          </section>}
        </section>
      </div>
    </main>
  );
}
