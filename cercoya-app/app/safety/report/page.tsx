"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type TripOption = { id: string; pickup_address: string; destination_address: string; requested_at: string; status: string };
type IncidentType = "unsafe_driving" | "harassment" | "accident" | "medical_emergency" | "vehicle_problem" | "route_or_location" | "threat_or_violence" | "other";

const copy = {
  es: { title:"Informar de un incidente de seguridad", intro:"Comunica una situación de riesgo relacionada con uno de tus viajes. El informe solo lo verá el equipo autorizado de TAXIYA.", trip:"Viaje relacionado", choose:"Selecciona un viaje", type:"Tipo de incidente", severity:"Gravedad", low:"Baja", medium:"Media", high:"Alta", critical:"Crítica", description:"Describe lo ocurrido (mínimo 10 caracteres)", danger:"Existe peligro inmediato", location:"Adjuntar mi ubicación actual", send:"Enviar informe", sending:"Enviando…", success:"Informe enviado al equipo de seguridad de TAXIYA.", error:"No se pudo enviar el informe. Comprueba los datos e inténtalo de nuevo.", loading:"Cargando tus viajes…", noTrips:"No se encontraron viajes vinculados a tu cuenta.", login:"Inicia sesión para informar de un incidente.", emergency:"Si existe peligro inmediato, llama al 112. Este formulario no contacta con emergencias.", back:"Volver", types:{unsafe_driving:"Conducción peligrosa",harassment:"Acoso o comportamiento inapropiado",accident:"Accidente",medical_emergency:"Emergencia médica",vehicle_problem:"Problema con el vehículo",route_or_location:"Ruta o ubicación",threat_or_violence:"Amenaza o violencia",other:"Otro"} },
  en: { title:"Report a safety incident", intro:"Report a safety concern related to one of your rides. Only TAXIYA's authorized team can view this report.", trip:"Related ride", choose:"Select a ride", type:"Incident type", severity:"Severity", low:"Low", medium:"Medium", high:"High", critical:"Critical", description:"Describe what happened (at least 10 characters)", danger:"There is immediate danger", location:"Attach my current location", send:"Send report", sending:"Sending…", success:"Your report was sent to TAXIYA's safety team.", error:"Could not send the report. Check the details and try again.", loading:"Loading your rides…", noTrips:"No rides were found for your account.", login:"Sign in to report an incident.", emergency:"If there is immediate danger, call 112. This form does not contact emergency services.", back:"Back", types:{unsafe_driving:"Unsafe driving",harassment:"Harassment or inappropriate behaviour",accident:"Accident",medical_emergency:"Medical emergency",vehicle_problem:"Vehicle problem",route_or_location:"Route or location",threat_or_violence:"Threat or violence",other:"Other"} },
  ru: { title:"Сообщить о происшествии", intro:"Сообщите об опасной ситуации, связанной с одной из ваших поездок. Отчёт увидит только уполномоченная команда TAXIYA.", trip:"Связанная поездка", choose:"Выберите поездку", type:"Тип происшествия", severity:"Серьёзность", low:"Низкая", medium:"Средняя", high:"Высокая", critical:"Критическая", description:"Опишите, что произошло (не менее 10 символов)", danger:"Есть непосредственная опасность", location:"Прикрепить моё текущее местоположение", send:"Отправить сообщение", sending:"Отправляем…", success:"Сообщение передано службе безопасности TAXIYA.", error:"Не удалось отправить сообщение. Проверьте данные и повторите.", loading:"Загружаем ваши поездки…", noTrips:"Поездки, связанные с вашей учётной записью, не найдены.", login:"Войдите, чтобы сообщить о происшествии.", emergency:"При непосредственной опасности звоните 112. Эта форма не связывается с экстренными службами.", back:"Назад", types:{unsafe_driving:"Опасное вождение",harassment:"Домогательства или неподобающее поведение",accident:"ДТП или авария",medical_emergency:"Медицинская экстренная ситуация",vehicle_problem:"Проблема с автомобилем",route_or_location:"Маршрут или местоположение",threat_or_violence:"Угроза или насилие",other:"Другое"} },
  fr: { title:"Signaler un incident de sécurité", intro:"Signalez un problème de sécurité lié à l'un de vos trajets. Seule l'équipe autorisée de TAXIYA pourra consulter ce rapport.", trip:"Trajet concerné", choose:"Choisir un trajet", type:"Type d'incident", severity:"Gravité", low:"Faible", medium:"Moyenne", high:"Élevée", critical:"Critique", description:"Décrivez les faits (10 caractères minimum)", danger:"Il existe un danger immédiat", location:"Joindre ma position actuelle", send:"Envoyer le signalement", sending:"Envoi…", success:"Votre signalement a été transmis à l'équipe sécurité de TAXIYA.", error:"Impossible d'envoyer le signalement. Vérifiez les informations.", loading:"Chargement de vos trajets…", noTrips:"Aucun trajet lié à votre compte n'a été trouvé.", login:"Connectez-vous pour signaler un incident.", emergency:"En cas de danger immédiat, appelez le 112. Ce formulaire ne contacte pas les services d'urgence.", back:"Retour", types:{unsafe_driving:"Conduite dangereuse",harassment:"Harcèlement ou comportement inapproprié",accident:"Accident",medical_emergency:"Urgence médicale",vehicle_problem:"Problème de véhicule",route_or_location:"Itinéraire ou position",threat_or_violence:"Menace ou violence",other:"Autre"} }
} as const;

export default function SafetyReportPage() {
  const [language] = useTaxiyaLanguage();
  const t = copy[language];
  const [trips, setTrips] = useState<TripOption[]>([]);
  const [tripId, setTripId] = useState("");
  const [incidentType, setIncidentType] = useState<IncidentType>("other");
  const [severity, setSeverity] = useState<"low"|"medium"|"high"|"critical">("medium");
  const [description, setDescription] = useState("");
  const [immediateDanger, setImmediateDanger] = useState(false);
  const [coordinates, setCoordinates] = useState<{latitude:number;longitude:number}|null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await getTaxiyaSession();
        if (!session) { if (active) setError(t.login); return; }
        const query = new URLSearchParams({
          select:"id,pickup_address,destination_address,requested_at,status",
          or:"(passenger_id.eq." + session.user_id + ",assigned_driver_id.eq." + session.user_id + ")",
          order:"requested_at.desc",
          limit:"50"
        });
        const response = await fetch("/api/supabase/rest/v1/trips?" + query.toString(), {cache:"no-store"});
        if (!response.ok) throw new Error(t.error);
        const rows = await response.json() as TripOption[];
        if (active) { setTrips(rows); if (rows[0]) setTripId(rows[0].id); }
      } catch { if (active) setError(t.error); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [t]);

  function attachLocation() {
    if (!navigator.geolocation) { setError(t.error); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => { setCoordinates({latitude:position.coords.latitude,longitude:position.coords.longitude}); setError(""); },
      () => setError(t.error),
      {enableHighAccuracy:true,timeout:10000,maximumAge:30000}
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tripId || description.trim().length < 10) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/supabase/rest/v1/trip_safety_reports", {
        method:"POST",
        headers:{"Content-Type":"application/json","Prefer":"return=minimal"},
        body:JSON.stringify({
          trip_id:tripId, incident_type:incidentType, severity,
          description:description.trim(), immediate_danger:immediateDanger,
          ...(coordinates ?? {})
        })
      });
      if (!response.ok) throw new Error(t.error);
      setNotice(t.success); setDescription(""); setImmediateDanger(false); setCoordinates(null);
    } catch { setError(t.error); }
    finally { setBusy(false); }
  }

  const tripLabel = (trip:TripOption) => new Date(trip.requested_at).toLocaleString(language === "ru" ? "ru-RU" : language === "fr" ? "fr-FR" : language === "en" ? "en-GB" : "es-ES") + " · " + trip.pickup_address + " → " + trip.destination_address;

  return <main className="min-h-screen bg-[#FFFDF8] px-4 py-8 text-[#28191A]">
    <section className="mx-auto max-w-2xl rounded-2xl border border-[#E8D9D4] bg-white p-5 shadow-sm sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-3"><span className="rounded-full bg-[#AA151B] px-3 py-1 text-xs font-extrabold text-white">TAXIYA · SAFETY</span><Link href="/" className="text-sm font-bold text-[#AA151B]">{t.back}</Link></div>
      <h1 className="text-2xl font-black sm:text-3xl">{t.title}</h1>
      <p className="mt-3 text-sm leading-6 text-[#625B5B]">{t.intro}</p>
      <p className="mt-4 rounded-xl border border-[#AA151B]/20 bg-[#FFF4F2] p-3 text-sm font-semibold text-[#870F16]">{t.emergency}</p>
      {loading ? <p className="mt-6 text-sm">{t.loading}</p> : trips.length === 0 ? <p className="mt-6 rounded-xl bg-[#FFF4C2] p-4 text-sm">{t.noTrips}</p> : <form onSubmit={submit} className="mt-6 space-y-5">
        <label className="block text-sm font-bold">{t.trip}<select required value={tripId} onChange={e=>setTripId(e.target.value)} className="mt-2 w-full rounded-xl border border-[#D8CECA] bg-white p-3 text-sm font-normal">{trips.map(trip=><option key={trip.id} value={trip.id}>{tripLabel(trip)}</option>)}</select></label>
        <label className="block text-sm font-bold">{t.type}<select value={incidentType} onChange={e=>setIncidentType(e.target.value as IncidentType)} className="mt-2 w-full rounded-xl border border-[#D8CECA] bg-white p-3 text-sm font-normal">{(Object.keys(t.types) as IncidentType[]).map(type=><option key={type} value={type}>{t.types[type]}</option>)}</select></label>
        <label className="block text-sm font-bold">{t.severity}<select value={severity} onChange={e=>setSeverity(e.target.value as typeof severity)} className="mt-2 w-full rounded-xl border border-[#D8CECA] bg-white p-3 text-sm font-normal"><option value="low">{t.low}</option><option value="medium">{t.medium}</option><option value="high">{t.high}</option><option value="critical">{t.critical}</option></select></label>
        <label className="block text-sm font-bold">{t.description}<textarea required minLength={10} maxLength={5000} rows={5} value={description} onChange={e=>setDescription(e.target.value)} className="mt-2 w-full rounded-xl border border-[#D8CECA] p-3 text-sm font-normal" /></label>
        <label className="flex items-start gap-3 rounded-xl border border-[#E8D9D4] p-3 text-sm font-semibold"><input type="checkbox" checked={immediateDanger} onChange={e=>setImmediateDanger(e.target.checked)} className="mt-1 h-4 w-4 accent-[#AA151B]" />{t.danger}</label>
        <button type="button" onClick={attachLocation} className="rounded-xl border border-[#AA151B] px-4 py-3 text-sm font-bold text-[#AA151B]">{t.location}{coordinates ? " ✓" : ""}</button>
        {error && <p role="alert" className="rounded-lg bg-[#FFF0EF] p-3 text-sm font-semibold text-[#AA151B]">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-[#EAF7EF] p-3 text-sm font-semibold text-[#21633E]">{notice}</p>}
        <button type="submit" disabled={busy || !tripId || description.trim().length < 10} className="w-full rounded-xl bg-[#AA151B] px-5 py-3.5 text-sm font-extrabold text-white disabled:opacity-50">{busy ? t.sending : t.send}</button>
      </form>}
      {!loading && trips.length === 0 && error && <p role="alert" className="mt-4 text-sm text-[#AA151B]">{error}</p>}
      <div className="mt-7 border-t border-[#EEE5E1] pt-5"><Link href="/support" className="text-sm font-bold text-[#AA151B] underline">{language === "ru" ? "Для обычных вопросов и обращений — администрация" : language === "en" ? "For general questions, contact administration" : language === "fr" ? "Pour les demandes générales, contactez l'administration" : "Para consultas generales, contacta con administración"}</Link></div>
    </section>
  </main>;
}
