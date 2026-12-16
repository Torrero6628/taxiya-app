"use client";

import { useEffect, useMemo, useState } from "react";

type AuditEntry = {
  id: string;
  province: string;
  operation: "INSERT" | "UPDATE";
  actor_id: string | null;
  changed_at: string;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown>;
};

type Tariff = {
  province: string;
  is_active: boolean;
  base_fare_cents: number | null;
  per_km_cents: number | null;
  per_minute_cents: number | null;
  minimum_fare_cents: number | null;
  category_multipliers: Record<string, number>;
  extra_fees_cents: Record<string, number>;
};

const categories = ["standard", "estate", "minivan", "premium", "wheelchair_accessible"] as const;
const fees = ["child_seat_infant", "child_seat_child", "child_seat_booster", "pet", "airport_meet_greet", "oversized_luggage"] as const;
const blank = (province: string): Tariff => ({ province, is_active: false, base_fare_cents: null, per_km_cents: null, per_minute_cents: null, minimum_fare_cents: null, category_multipliers: { standard: 1 }, extra_fees_cents: {} });
const euro = (cents: number | null | undefined) => cents == null ? "" : (cents / 100).toFixed(2);
const cents = (value: string) => value.trim() === "" ? null : Math.round(Number(value) * 100);

export default function AdminRideTariffsPage() {
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [selected, setSelected] = useState("");
  const [current, setCurrent] = useState<Tariff | null>(null);
  const [message, setMessage] = useState("Cargando tarifas…");
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    try {
      const response = await fetch("/api/admin/ride-tariffs", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar las tarifas.");
      const rows = data.tariffs as Tariff[];
      setTariffs(rows);
      setAudit(Array.isArray(data.audit) ? data.audit as AuditEntry[] : []);
      const province = selected || rows[0]?.province || "";
      setSelected(province);
      setCurrent(rows.find((row) => row.province === province) || (province ? blank(province) : null));
      setMessage(rows.length + " territorios cargados. Las tarifas siguen desactivadas hasta su aprobación.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error al cargar.");
    } finally { setBusy(false); }
  }

  useEffect(() => { void load(); }, []);

  const activeCount = useMemo(() => tariffs.filter((item) => item.is_active).length, [tariffs]);

  function update(patch: Partial<Tariff>) {
    setCurrent((value) => value ? { ...value, ...patch } : value);
  }

  async function save() {
    if (!current) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/ride-tariffs", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(current),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
      setMessage("Tarifa guardada para " + current.province + ".");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error al guardar.");
    } finally { setBusy(false); }
  }

  const numberField = (label: string, value: number | null, onChange: (value: number | null) => void) => (
    <label className="block text-sm font-semibold text-[#40352E]">{label}
      <div className="mt-1 flex items-center rounded-xl border border-[#DED7C8] bg-white px-3">
        <span className="text-[#756B60]">€</span>
        <input className="w-full bg-transparent p-3 outline-none" type="number" min="0" max="10000" step="0.01" value={euro(value)} onChange={(event) => onChange(cents(event.target.value))} placeholder="0,00" />
      </div>
    </label>
  );

  return (
    <main className="min-h-screen bg-[#FAF7EA] px-4 py-8 text-[#211C18]">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="rounded-2xl border-t-4 border-[#AA151B] bg-[#F5C400] p-5">
          <h1 className="text-2xl font-black">Administración · Tarifas TAXIYA</h1>
          <p className="mt-2 text-sm">Configuración por provincia. Solo administradores autorizados pueden consultar y guardar estos importes. Introduce importes finales para el pasajero, con IVA incluido.</p>
          <p className="mt-3 text-sm font-bold">{activeCount} de {tariffs.length} territorios activos</p>
        </header>
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <label className="block text-sm font-bold">Provincia o ciudad autónoma
            <select className="mt-2 w-full rounded-xl border border-[#DED7C8] bg-[#FAF7EA] p-3" value={selected} onChange={(event) => {
              const province = event.target.value; setSelected(province);
              setCurrent(tariffs.find((row) => row.province === province) || blank(province));
            }}>
              {tariffs.map((row) => <option key={row.province} value={row.province}>{row.province}{row.is_active ? " · Activa" : " · Sin activar"}</option>)}
            </select>
          </label>
          {current && <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {numberField("Tarifa base", current.base_fare_cents, (value) => update({ base_fare_cents: value }))}
              {numberField("Precio por kilómetro", current.per_km_cents, (value) => update({ per_km_cents: value }))}
              {numberField("Precio por minuto", current.per_minute_cents, (value) => update({ per_minute_cents: value }))}
              {numberField("Tarifa mínima", current.minimum_fare_cents, (value) => update({ minimum_fare_cents: value }))}
            </div>
            <h2 className="mt-7 text-lg font-extrabold">Multiplicadores por vehículo</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {categories.map((category) => <label key={category} className="text-sm font-semibold">{category === "standard" ? "Standard" : category}
                <input className="mt-1 w-full rounded-xl border border-[#DED7C8] p-3" type="number" min="1" max="5" step="0.01" value={current.category_multipliers[category] ?? ""} onChange={(event) => update({ category_multipliers: { ...current.category_multipliers, [category]: event.target.value === "" ? undefined as never : Number(event.target.value) } })} placeholder={category === "standard" ? "1.00" : "Sin configurar"} />
              </label>)}
            </div>
            <h2 className="mt-7 text-lg font-extrabold">Дополнительные услуги / Servicios adicionales</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {fees.map((fee) => <div key={fee}>{numberField(({ child_seat_infant: "Silla bebé", child_seat_child: "Silla niño", child_seat_booster: "Elevador", pet: "Mascota", airport_meet_greet: "Recepción aeropuerto", oversized_luggage: "Equipaje voluminoso" } as Record<string, string>)[fee], current.extra_fees_cents[fee] ?? null, (value) => update({ extra_fees_cents: { ...current.extra_fees_cents, ...(value === null ? { [fee]: undefined as never } : { [fee]: value }) } }))}</div>)}
            </div>
            <label className="mt-7 flex items-center gap-3 rounded-xl bg-[#FAF7EA] p-4 font-bold">
              <input type="checkbox" checked={current.is_active} onChange={(event) => update({ is_active: event.target.checked })} />
              Activar tarifa para esta provincia
            </label>
            <p className="mt-3 text-xs text-[#746C62]">No actives la provincia hasta que todos los importes y categorías estén aprobados. Introduce importes finales con IVA incluido; se guardan en céntimos de euro.</p>
            <button type="button" disabled={busy} onClick={() => void save()} className="mt-5 w-full rounded-xl bg-[#AA151B] p-4 font-extrabold text-white disabled:opacity-50">{busy ? "Guardando…" : "Guardar configuración"}</button>
          </>}
          <p role="status" className="mt-4 text-sm">{message}</p>
        </section>
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-extrabold">Historial de cambios de tarifas</h2>
          <p className="mt-1 text-sm text-[#746C62]">Últimos 100 cambios. Cada modificación conserva el valor anterior y el nuevo.</p>
          {audit.length === 0 ? <p className="mt-4 text-sm text-[#746C62]">Todavía no hay cambios registrados.</p> : (
            <ol className="mt-4 divide-y divide-[#EEE8DC]">
              {audit.map((entry) => {
                const previous = entry.old_values?.base_fare_cents;
                const next = entry.new_values.base_fare_cents;
                const money = (value: unknown) => typeof value === "number" ? "€" + (value / 100).toFixed(2) : "sin definir";
                return (
                  <li key={entry.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong>{entry.province}</strong>
                      <span className="text-xs text-[#746C62]">{new Date(entry.changed_at).toLocaleString("es-ES")}</span>
                    </div>
                    <p className="mt-1 text-sm">{entry.operation === "INSERT" ? "Tarifa creada" : "Tarifa modificada"} · Tarifa base: {money(previous)} → {money(next)}</p>
                    <p className="mt-1 break-all text-xs text-[#746C62]">Administrador: {entry.actor_id || "No disponible"}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </main>
  );
}
