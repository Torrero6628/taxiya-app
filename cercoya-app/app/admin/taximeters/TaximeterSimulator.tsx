"use client";

import { useCallback, useEffect, useState } from "react";
import { getTaxiyaSession } from "@/lib/taxiya-session";

// TEST ONLY panel. The server route answers 404 unless TAXIYA_TAXIMETER_SIMULATOR=1 and the
// database is not production, so on the live site this panel never appears.
type SimDevice = { id: string; device_id: string; active_trip_id: string | null };

export default function TaximeterSimulator() {
  const [enabled, setEnabled] = useState(false);
  const [devices, setDevices] = useState<SimDevice[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [fare, setFare] = useState("12.50");
  const [km, setKm] = useState("5");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const session = await getTaxiyaSession();
    if (!session) return;
    const response = await fetch("/api/admin/taximeter-simulator", { headers: { Authorization: "Bearer " + session.access_token }, cache: "no-store" });
    if (!response.ok) { setEnabled(false); return; }
    const result = await response.json() as { devices?: SimDevice[] };
    const list = result.devices || [];
    setEnabled(true);
    setDevices(list);
    setDeviceId((current) => current || list.find((d) => d.active_trip_id)?.id || list[0]?.id || "");
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function send() {
    const session = await getTaxiyaSession();
    if (!session) return;
    const fareCents = Math.round(Number(fare.replace(",", ".")) * 100);
    const meters = Math.round(Number(km.replace(",", ".")) * 1000);
    if (!Number.isFinite(fareCents) || fareCents < 1) { setMessage("Importe no válido."); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/taximeter-simulator", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId, fare_cents: fareCents, distance_meters: Number.isFinite(meters) && meters >= 0 ? meters : undefined }),
      });
      const result = await response.json() as { error?: string; result?: { error?: string } };
      if (!response.ok) throw new Error(result.error || result.result?.error || "La lectura fue rechazada.");
      setMessage("Lectura enviada. El conductor ya puede finalizar el viaje.");
      void load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error del simulador.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;
  return (
    <div className="mt-8 rounded-2xl border-2 border-dashed border-[#AA151B] p-5">
      <h2 className="text-lg font-extrabold text-[#AA151B]">Simulador de taxímetro · SOLO PRUEBAS</h2>
      <p className="mt-2 text-xs leading-5 text-[#64766f]">Envía una lectura firmada por el mismo camino que un taxímetro real. Solo para el entorno de pruebas; no existe en producción. Registra antes un dispositivo con «Otro gateway compatible».</p>
      {devices.length === 0 ? <p className="mt-3 text-sm">No hay taxímetros de prueba (proveedor «other»).</p> : <div className="mt-4 grid gap-3 md:grid-cols-4">
        <select aria-label="Taxímetro de prueba" value={deviceId} onChange={(e) => setDeviceId(e.target.value)} className="rounded-xl border border-[#E8D9D4] bg-white px-3 py-2 text-sm md:col-span-2">
          {devices.map((d) => <option key={d.id} value={d.id}>{d.device_id}{d.active_trip_id ? " · viaje en curso" : " · sin viaje"}</option>)}
        </select>
        <label className="text-sm font-bold">Importe €<input inputMode="decimal" value={fare} onChange={(e) => setFare(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E8D9D4] px-3 py-2" /></label>
        <label className="text-sm font-bold">Km<input inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} className="mt-1 w-full rounded-xl border border-[#E8D9D4] px-3 py-2" /></label>
        <button type="button" disabled={busy || !deviceId} onClick={() => void send()} className="rounded-xl bg-[#AA151B] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50 md:col-span-4">{busy ? "Enviando…" : "Parar taxímetro y enviar lectura"}</button>
      </div>}
      {message && <p role="status" className="mt-3 text-sm text-[#870F16]">{message}</p>}
    </div>
  );
}
