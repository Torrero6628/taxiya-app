"use client";

import { useEffect, useState } from "react";

type Tariff = {
  id: string; jurisdiction_type: string; jurisdiction_code: string; jurisdiction_name: string; province: string;
  tariff_code: string; tariff_name: string; effective_from: string; effective_to: string | null;
  start_fare_cents: number | null; minimum_fare_cents: number | null; distance_unit_meters: number | null;
  distance_unit_fare_cents: number | null; time_unit_seconds: number | null; time_unit_fare_cents: number | null;
  waiting_minute_fare_cents: number | null; extras_cents: Record<string, number>; status: string;
  official_source_url: string | null; official_source_title: string | null; verified_at: string | null;
};
type Draft = Omit<Tariff,"id"|"verified_at">;
const empty: Draft = {
  jurisdiction_type:"municipality", jurisdiction_code:"", jurisdiction_name:"", province:"",
  tariff_code:"DIA", tariff_name:"Tarifa diurna", effective_from:new Date().toISOString().slice(0,10), effective_to:null,
  start_fare_cents:null, minimum_fare_cents:null, distance_unit_meters:null, distance_unit_fare_cents:null,
  time_unit_seconds:null, time_unit_fare_cents:null, waiting_minute_fare_cents:null, extras_cents:{}, status:"draft",
  official_source_url:null, official_source_title:null
};
const euro = (v:number|null) => v == null ? "" : (v/100).toFixed(2);
const money = (v:number|null) => v == null ? "—" : "€"+(v/100).toFixed(2);

export default function AdminTaxiMeterTariffsPage() {
  const [rows,setRows]=useState<Tariff[]>([]);
  const [draft,setDraft]=useState<Draft>(empty);
  const [audit,setAudit]=useState<Array<Record<string,unknown>>>([]);
  const [message,setMessage]=useState("Cargando tarifas oficiales…");
  const [busy,setBusy]=useState(false);
  async function load() {
    setBusy(true);
    try {
      const r=await fetch("/api/admin/taxi-meter-tariffs",{cache:"no-store"});
      const d=await r.json();
      if(!r.ok) throw new Error(d.error||"No se pudieron cargar las tarifas.");
      setRows(d.tariffs||[]); setAudit(d.audit||[]);
      setMessage((d.tariffs||[]).length+" tarifas cargadas. No se inventan importes oficiales.");
    } catch(e) { setMessage(e instanceof Error?e.message:"Error de carga."); }
    finally { setBusy(false); }
  }
  useEffect(()=>{void load();},[]);
  function set<K extends keyof Draft>(key:K,value:Draft[K]) { setDraft(old=>({...old,[key]:value})); }
  function centsInput(value:string) { return value.trim()===""?null:Math.round(Number(value)*100); }
  async function create() {
    setBusy(true); setMessage("");
    try {
      const r=await fetch("/api/admin/taxi-meter-tariffs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)});
      const d=await r.json(); if(!r.ok) throw new Error(d.error||"No se pudo guardar.");
      setDraft(empty); await load(); setMessage("Tarifa guardada como "+draft.status+".");
    } catch(e) { setMessage(e instanceof Error?e.message:"Error al guardar."); }
    finally { setBusy(false); }
  }
  async function status(id:string,status:string) {
    setBusy(true);
    try {
      const r=await fetch("/api/admin/taxi-meter-tariffs",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,status})});
      const d=await r.json(); if(!r.ok) throw new Error(d.error||"No se pudo cambiar el estado.");
      await load(); setMessage("Estado actualizado: "+status+".");
    } catch(e) { setMessage(e instanceof Error?e.message:"Error."); }
    finally { setBusy(false); }
  }
  const input="mt-1 w-full rounded-lg border border-[#d8d0c2] bg-white p-3 text-sm";
  const label="block text-sm font-semibold text-[#40352e]";
  const moneyField=(name:string,key:keyof Draft)=><label className={label}>{name} (€)<input className={input} type="number" min="0" step="0.01" value={euro(draft[key] as number|null)} onChange={e=>set(key,centsInput(e.target.value) as never)} /></label>;
  return <main className="min-h-screen bg-[#faf7ea] px-4 py-8 text-[#211c18]"><div className="mx-auto max-w-5xl space-y-6">
    <header className="rounded-2xl border-t-4 border-[#aa151b] bg-[#f5c400] p-5"><h1 className="text-2xl font-black">TAXIYA · Tarifas oficiales de taxímetro</h1><p className="mt-2 text-sm">Tarifas TAXI independientes de VTC. Los importes solo se activan con fuente oficial y validación administrativa.</p><p className="mt-2 font-bold">{rows.filter(x=>x.status==="active").length} activas · {rows.length} registradas</p></header>
    <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="text-xl font-extrabold">Registrar tarifa</h2><p className="mt-1 text-sm text-[#746c62]">Introduce los importes exactos publicados por la autoridad competente. Todos los importes se almacenan en céntimos.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <label className={label}>Ámbito<select className={input} value={draft.jurisdiction_type} onChange={e=>set("jurisdiction_type",e.target.value)}><option value="municipality">Municipio</option><option value="province">Provincia</option><option value="autonomous_community">Comunidad autónoma</option></select></label>
        <label className={label}>Código territorial<input className={input} value={draft.jurisdiction_code} onChange={e=>set("jurisdiction_code",e.target.value)} placeholder="Ej. ES-MAD-MAD" /></label>
        <label className={label}>Nombre del ámbito<input className={input} value={draft.jurisdiction_name} onChange={e=>set("jurisdiction_name",e.target.value)} placeholder="Municipio / provincia" /></label>
        <label className={label}>Provincia<input className={input} value={draft.province} onChange={e=>set("province",e.target.value)} /></label>
        <label className={label}>Código de tarifa<input className={input} value={draft.tariff_code} onChange={e=>set("tariff_code",e.target.value)} placeholder="DIA / NOCHE / FESTIVO" /></label>
        <label className={label}>Nombre de tarifa<input className={input} value={draft.tariff_name} onChange={e=>set("tariff_name",e.target.value)} /></label>
        <label className={label}>Vigente desde<input className={input} type="date" value={draft.effective_from} onChange={e=>set("effective_from",e.target.value)} /></label>
        <label className={label}>Vigente hasta<input className={input} type="date" value={draft.effective_to||""} onChange={e=>set("effective_to",e.target.value||null)} /></label>
        {moneyField("Bajada de bandera","start_fare_cents")}
        {moneyField("Carrera mínima","minimum_fare_cents")}
        <label className={label}>Unidad de distancia (metros)<input className={input} type="number" min="1" value={draft.distance_unit_meters??""} onChange={e=>set("distance_unit_meters",e.target.value===""?null:Number(e.target.value))} /></label>
        {moneyField("Precio por unidad de distancia","distance_unit_fare_cents")}
        <label className={label}>Unidad de tiempo (segundos)<input className={input} type="number" min="1" value={draft.time_unit_seconds??""} onChange={e=>set("time_unit_seconds",e.target.value===""?null:Number(e.target.value))} /></label>
        {moneyField("Precio por unidad de tiempo","time_unit_fare_cents")}
        {moneyField("Espera por minuto","waiting_minute_fare_cents")}
        <label className={label}>Fuente oficial (URL HTTPS)<input className={input} type="url" value={draft.official_source_url||""} onChange={e=>set("official_source_url",e.target.value||null)} placeholder="https://…" /></label>
        <label className={label}>Título / referencia oficial<input className={input} value={draft.official_source_title||""} onChange={e=>set("official_source_title",e.target.value||null)} /></label>
        <label className={label}>Estado<select className={input} value={draft.status} onChange={e=>set("status",e.target.value)}><option value="draft">Borrador</option><option value="verified">Verificada</option><option value="active">Activa</option></select></label>
      </div>
      <button disabled={busy} onClick={()=>void create()} className="mt-5 w-full rounded-xl bg-[#aa151b] p-4 font-extrabold text-white disabled:opacity-50">{busy?"Guardando…":"Guardar tarifa oficial"}</button>
      <p role="status" className="mt-3 text-sm">{message}</p>
    </section>
    <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="text-xl font-extrabold">Tarifas registradas</h2>{rows.length===0?<p className="mt-3 text-sm text-[#746c62]">Todavía no hay tarifas registradas.</p>:<div className="mt-3 space-y-3">{rows.map(t=><article key={t.id} className="rounded-xl border border-[#e7e0d4] p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-bold">{t.jurisdiction_name} · {t.tariff_name}</h3><p className="text-xs text-[#746c62]">{t.province} · {t.jurisdiction_type} · {t.tariff_code} · {t.effective_from}{t.effective_to?" — "+t.effective_to:""}</p></div><span className="rounded-full bg-[#f5f0e5] px-3 py-1 text-xs font-bold">{t.status}</span></div><p className="mt-2 text-sm">Bajada {money(t.start_fare_cents)} · Mínima {money(t.minimum_fare_cents)} · Distancia {t.distance_unit_meters??"—"} m / {money(t.distance_unit_fare_cents)} · Tiempo {t.time_unit_seconds??"—"} s / {money(t.time_unit_fare_cents)} · Espera {money(t.waiting_minute_fare_cents)}/min</p>{t.official_source_url&&<a className="mt-2 inline-block break-all text-sm underline" href={t.official_source_url} target="_blank" rel="noreferrer">{t.official_source_title||"Fuente oficial"}</a>}<div className="mt-3 flex flex-wrap gap-2">{t.status==="draft"&&<button disabled={busy} onClick={()=>void status(t.id,"verified")} className="rounded-lg bg-[#f5c400] px-3 py-2 text-sm font-bold">Marcar verificada</button>}{t.status==="verified"&&<button disabled={busy} onClick={()=>void status(t.id,"active")} className="rounded-lg bg-[#aa151b] px-3 py-2 text-sm font-bold text-white">Activar tarifa</button>}{t.status!=="retired"&&<button disabled={busy} onClick={()=>void status(t.id,"retired")} className="rounded-lg border px-3 py-2 text-sm">Retirar</button>}</div></article>)}</div>}</section>
    <section className="rounded-2xl bg-white p-5 shadow-sm"><h2 className="text-lg font-extrabold">Registro de auditoría</h2><p className="mt-1 text-sm text-[#746c62]">Últimos {audit.length} cambios administrativos.</p>{audit.slice(0,30).map(a=><p key={String(a.id)} className="border-b py-2 text-xs">{String(a.operation)} · {String(a.changed_at)} · {String(a.actor_id||"")}</p>)}</section>
  </div></main>;
}
