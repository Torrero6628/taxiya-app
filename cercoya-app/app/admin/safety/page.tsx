"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getTaxiyaSession } from "@/lib/taxiya-session";
import { useTaxiyaLanguage } from "@/lib/use-taxiya-language";

type Status = "open" | "reviewing" | "escalated" | "resolved" | "closed";
type Report = { id:string; trip_id:string; reporter_id:string; incident_type:string; severity:string; description:string; incident_at:string; latitude:number|null; longitude:number|null; immediate_danger:boolean; status:Status; created_at:string; resolved_at:string|null; admin_notes:string };
const words = {
  es:{title:"Revisión de seguridad",intro:"Cola privada de incidentes de seguridad de viajes.",denied:"Acceso restringido al personal administrador.",error:"No se pudieron cargar o guardar los informes.",loading:"Cargando informes…",empty:"No hay informes de seguridad.",status:"Estado",notes:"Notas internas de administración",save:"Guardar revisión",saving:"Guardando…",saved:"Guardado",open:"Abierto",reviewing:"En revisión",escalated:"Escalado",resolved:"Resuelto",closed:"Cerrado",danger:"Peligro inmediato",trip:"Viaje",reporter:"Usuario",created:"Recibido",back:"Volver"},
  en:{title:"Safety review",intro:"Private queue of ride safety incidents.",denied:"Access is restricted to administrator staff.",error:"Could not load or save reports.",loading:"Loading reports…",empty:"There are no safety reports.",status:"Status",notes:"Internal administrator notes",save:"Save review",saving:"Saving…",saved:"Saved",open:"Open",reviewing:"Under review",escalated:"Escalated",resolved:"Resolved",closed:"Closed",danger:"Immediate danger",trip:"Ride",reporter:"User",created:"Received",back:"Back"},
  ru:{title:"Разбор происшествий",intro:"Закрытая очередь сообщений о безопасности поездок.",denied:"Доступ разрешён только администраторам.",error:"Не удалось загрузить или сохранить сообщения.",loading:"Загружаем сообщения…",empty:"Сообщений о происшествиях пока нет.",status:"Статус",notes:"Внутренние заметки администрации",save:"Сохранить разбор",saving:"Сохраняем…",saved:"Сохранено",open:"Открыто",reviewing:"На рассмотрении",escalated:"Передано ответственному",resolved:"Решено",closed:"Закрыто",danger:"Непосредственная опасность",trip:"Поездка",reporter:"Пользователь",created:"Получено",back:"Назад"},
  fr:{title:"Suivi des incidents",intro:"File privée des incidents de sécurité liés aux trajets.",denied:"Accès réservé aux administrateurs.",error:"Impossible de charger ou d'enregistrer les signalements.",loading:"Chargement…",empty:"Aucun incident signalé.",status:"Statut",notes:"Notes internes de l'administration",save:"Enregistrer le suivi",saving:"Enregistrement…",saved:"Enregistré",open:"Ouvert",reviewing:"En cours d'examen",escalated:"Transmis",resolved:"Résolu",closed:"Fermé",danger:"Danger immédiat",trip:"Trajet",reporter:"Utilisateur",created:"Reçu",back:"Retour"}
} as const;
const statuses:Status[] = ["open","reviewing","escalated","resolved","closed"];

export default function AdminSafetyPage(){
  const [language]=useTaxiyaLanguage();
  const t=words[language];
  const [reports,setReports]=useState<Report[]>([]);
  const [drafts,setDrafts]=useState<Record<string,{status:Status;notes:string}>>({});
  const [busy,setBusy]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [denied,setDenied]=useState(false);
  const [error,setError]=useState("");
  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const session=await getTaxiyaSession();
      if(!session){setDenied(true);return;}
      const profile=await fetch("/api/supabase/rest/v1/profiles?"+new URLSearchParams({select:"is_admin",id:"eq."+session.user_id}),{cache:"no-store"});
      if(!profile.ok)throw new Error(t.error);
      const profileRows=await profile.json() as Array<{is_admin:boolean}>;
      if(profileRows[0]?.is_admin!==true){setDenied(true);return;}
      const [response,reviewsResponse]=await Promise.all([
        fetch("/api/supabase/rest/v1/trip_safety_reports?"+new URLSearchParams({select:"id,trip_id,reporter_id,incident_type,severity,description,incident_at,latitude,longitude,immediate_danger,status,created_at,resolved_at",order:"immediate_danger.desc,created_at.desc",limit:"100"}),{cache:"no-store"}),
        fetch("/api/supabase/rest/v1/trip_safety_report_reviews?"+new URLSearchParams({select:"report_id,admin_notes"}),{cache:"no-store"})
      ]);
      if(!response.ok||!reviewsResponse.ok)throw new Error(t.error);
      const rows=await response.json() as Omit<Report,"admin_notes">[];
      const reviews=await reviewsResponse.json() as Array<{report_id:string;admin_notes:string}>;
      const notesByReport=new Map(reviews.map(review=>[review.report_id,review.admin_notes]));
      const enrichedRows:Report[]=rows.map(row=>({...row,admin_notes:notesByReport.get(row.id)??""}));
      setReports(enrichedRows);
      setDrafts(Object.fromEntries(enrichedRows.map(row=>[row.id,{status:row.status,notes:row.admin_notes}])));
    }catch{setError(t.error);}
    finally{setLoading(false);}
  },[t]);
  useEffect(()=>{void load();},[load]);
  async function save(report:Report){
    const draft=drafts[report.id];if(!draft)return;
    setBusy(report.id);setError("");
    try{
      const response=await fetch("/api/supabase/rest/v1/trip_safety_reports?id=eq."+report.id,{
        method:"PATCH",headers:{"Content-Type":"application/json","Prefer":"return=minimal"},
        body:JSON.stringify({status:draft.status})
      });
      if(!response.ok)throw new Error(t.error);
      const reviewResponse=await fetch("/api/supabase/rest/v1/trip_safety_report_reviews?on_conflict=report_id",{
        method:"POST",
        headers:{"Content-Type":"application/json","Prefer":"resolution=merge-duplicates,return=minimal"},
        body:JSON.stringify({report_id:report.id,admin_notes:draft.notes.trim()})
      });
      if(!reviewResponse.ok)throw new Error(t.error);
      await load();
    }catch{setError(t.error);}
    finally{setBusy(null);}
  }
  return <main className="min-h-screen bg-[#FFFDF8] px-4 py-8 text-[#28191A]"><section className="mx-auto max-w-4xl rounded-2xl border border-[#E8D9D4] bg-white p-5 sm:p-8">
    <div className="flex items-center justify-between gap-3"><span className="rounded-full bg-[#AA151B] px-3 py-1 text-xs font-extrabold text-white">TAXIYA · ADMIN</span><Link href="/" className="text-sm font-bold text-[#AA151B]">{t.back}</Link></div>
    <h1 className="mt-5 text-2xl font-black">{t.title}</h1><p className="mt-2 text-sm text-[#625B5B]">{t.intro}</p>
    {denied&&<p className="mt-5 rounded-xl bg-[#FFF0EF] p-4 text-sm font-bold text-[#AA151B]">{t.denied}</p>}
    {error&&<p role="alert" className="mt-5 rounded-xl bg-[#FFF0EF] p-4 text-sm text-[#AA151B]">{error}</p>}
    {loading?<p className="mt-6 text-sm">{t.loading}</p>:!denied&&reports.length===0?<p className="mt-6 rounded-xl bg-[#FFF4C2] p-4 text-sm">{t.empty}</p>:<div className="mt-6 space-y-5">{reports.map(report=>{const draft=drafts[report.id]??{status:report.status,notes:report.admin_notes??""};return <article key={report.id} className="rounded-xl border border-[#E8D9D4] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-extrabold uppercase text-[#AA151B]">{report.incident_type.replaceAll("_"," ")} · {report.severity}</span><span className="text-xs text-[#625B5B]">{new Date(report.created_at).toLocaleString()}</span></div>
      {report.immediate_danger&&<p className="mt-3 rounded-lg bg-[#FFF0EF] p-2 text-sm font-extrabold text-[#AA151B]">⚠ {t.danger}</p>}
      <p className="mt-3 whitespace-pre-wrap text-sm leading-6">{report.description}</p>
      <div className="mt-3 grid gap-2 text-xs text-[#625B5B] sm:grid-cols-2"><p>{t.trip}: {report.trip_id}</p><p>{t.reporter}: {report.reporter_id}</p><p>{new Date(report.incident_at).toLocaleString()}</p>{report.latitude!==null&&report.longitude!==null&&<p>{report.latitude.toFixed(5)}, {report.longitude.toFixed(5)}</p>}</div>
      <label className="mt-4 block text-sm font-bold">{t.status}<select value={draft.status} onChange={e=>setDrafts(current=>({...current,[report.id]:{...draft,status:e.target.value as Status}}))} className="mt-2 w-full rounded-lg border border-[#D8CECA] bg-white p-3 text-sm font-normal">{statuses.map(status=><option key={status} value={status}>{t[status]}</option>)}</select></label>
      <label className="mt-3 block text-sm font-bold">{t.notes}<textarea rows={3} maxLength={5000} value={draft.notes} onChange={e=>setDrafts(current=>({...current,[report.id]:{...draft,notes:e.target.value}}))} className="mt-2 w-full rounded-lg border border-[#D8CECA] p-3 text-sm font-normal"/></label>
      <button type="button" disabled={busy===report.id} onClick={()=>void save(report)} className="mt-3 rounded-xl bg-[#AA151B] px-4 py-3 text-sm font-extrabold text-white disabled:opacity-50">{busy===report.id?t.saving:t.save}</button>
    </article>;})}</div>}
  </section></main>;
}
