"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getTaxiyaSession } from "@/lib/taxiya-session";

type Vehicle = { id: string; service_type: string; make: string; model: string; plate_number: string; service_province: string; service_autonomous_community?: string | null; service_area?: string | null; verification_status: string };
type Tariff = { id: string; jurisdiction_type: string; jurisdiction_name: string; province: string; tariff_code: string; tariff_name: string; effective_from: string; effective_to: string | null; status: string; coverage_municipalities?: string[] };
type Device = { id: string; vehicle_id: string; provider: string; device_id: string; tariff_ids: string[]; tariff_codes?: Array<{ tariff_id: string; provider_tariff_code: string }>; is_active: boolean; active_trip_id: string | null; created_at: string };
function tariffMatchesVehicle(tariff: Tariff, vehicle: Vehicle | undefined) {
  if (!vehicle || tariff.province.trim().toLocaleLowerCase("es") !== (vehicle.service_province || "").trim().toLocaleLowerCase("es")) return false;
  const same = (a: string | null | undefined, b: string | null | undefined) => (a || "").trim().toLocaleLowerCase("es") === (b || "").trim().toLocaleLowerCase("es");
  return tariff.jurisdiction_type === "province" ||
    (tariff.jurisdiction_type === "municipality" && (same(tariff.jurisdiction_name, vehicle.service_area) ||
      (tariff.coverage_municipalities || []).some((name) => same(name, vehicle.service_area)))) ||
    (tariff.jurisdiction_type === "autonomous_community" && same(tariff.jurisdiction_name, vehicle.service_autonomous_community));
}


export default function AdminTaximetersPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [tariffIds, setTariffIds] = useState<string[]>([]);
  const [provider, setProvider] = useState("other");
  const [deviceId, setDeviceId] = useState("");
  const [secret, setSecret] = useState("");\n  const [codeInputs, setCodeInputs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const session = await getTaxiyaSession();
    if (!session) { setMessage("Inicia sesión con la cuenta administradora."); setLoading(false); return; }
    try {
      const response = await fetch("/api/admin/taximeter-devices", { headers: {}, cache: "no-store" });
      const result = await response.json() as { vehicles?: Vehicle[]; devices?: Device[]; tariffs?: Tariff[]; error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudieron cargar los taxímetros.");
      const nextVehicles = result.vehicles || [];
      setVehicles(nextVehicles);
      setDevices(result.devices || []);
      setTariffs(result.tariffs || []);
      setTariffIds((current) => current.length ? current : (result.tariffs || []).filter((tariff) => tariffMatchesVehicle(tariff, nextVehicles.find((vehicle) => vehicle.id === vehicleId) || nextVehicles[0])).map((tariff) => tariff.id));
      setVehicleId((current) => current || nextVehicles[0]?.id || "");
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Error al cargar los taxímetros.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => { void load(); });
    return () => window.cancelAnimationFrame(frame);
  }, [load]);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const session = await getTaxiyaSession();
    if (!session) { setMessage("Inicia sesión con la cuenta administradora."); return; }
    setBusy(true);
    setSecret("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/taximeter-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "register", vehicle_id: vehicleId, provider, device_id: deviceId.trim(), tariff_ids: tariffIds }),
      });
      const result = await response.json() as { webhook_secret?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo registrar el taxímetro.");
      setSecret(result.webhook_secret || "");
      setDeviceId("");
      await load();
      setMessage("Taxímetro registrado. Copia el secreto ahora; no volverá a mostrarse.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo registrar el taxímetro.");
    } finally {
      setBusy(false);
    }
  }

  async function disable(id: string) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage("Inicia sesión con la cuenta administradora."); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/taximeter-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable", device_id: id }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "No se pudo desactivar el dispositivo.");
      await load();
      setMessage("Dispositivo desactivado.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo desactivar el dispositivo.");
    } finally {
      setBusy(false);
    }
  }

  async function saveTariffCodes(device: Device) {
    const session = await getTaxiyaSession();
    if (!session) { setMessage("Inicia sesión con la cuenta administradora."); return; }
    const tariff_codes = device.tariff_ids.map((tariff_id) => ({
      tariff_id,
      provider_tariff_code: (codeInputs[device.id + ":" + tariff_id] || device.tariff_codes?.find((row) => row.tariff_id === tariff_id)?.provider_tariff_code || "").trim(),
    }));
    if (tariff_codes.some((row) => !/^[A-Za-z0-9._-]{1,32}$/.test(row.provider_tariff_code)) ||
        new Set(tariff_codes.map((row) => row.provider_tariff_code.toUpperCase())).size !== tariff_codes.length) {
      setMessage("Introduce un código físico único para cada tarifa (por ejemplo, el código que muestra el taxímetro).");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/taximeter-devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "map_tariff_codes", device_id: device.id, tariff_codes }),
      });
      const result = await response.json() as { error?: string; mapped_count?: number };
      if (!response.ok) throw new Error(result.error || "No se pudieron guardar los códigos.");
      await load();
      setMessage("Códigos del taxímetro asociados: " + (result.mapped_count || 0) + ".");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudieron guardar los códigos.");
    } finally {
      setBusy(false);
    }
  }

  async function copySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setMessage("Secreto copiado. Guárdalo de forma segura en el gateway.");
    } catch {
      setMessage("Selecciona y copia manualmente el secreto.");
    }
  }

  return (
    <main className="min-h-screen bg-[#FFFBF2] px-5 py-8 text-[#28191A] sm:py-14">
      <section className="mx-auto max-w-5xl rounded-[2rem] border border-[#F2E7E3] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(13,54,46,0.28)] sm:p-9">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link href="/admin/verification" className="text-lg font-black tracking-[0.17em] text-[#AA151B]">TAXIYA · ADMIN</Link>
          <button type="button" onClick={() => void load()} disabled={loading} className="rounded-xl border border-[#E8D9D4] px-4 py-2 text-sm font-bold text-[#AA151B]">Actualizar</button>
        </header>
        <h1 className="text-3xl font-black tracking-tight">Registro de taxímetros</h1>
        <p className="mt-2 text-sm leading-6 text-[#64766f]">Solo se pueden asociar dispositivos a vehículos Taxi aprobados. El secreto se genera una sola vez.</p>
        {message && <p role="status" className="mt-5 rounded-xl bg-[#FFF4C2] p-4 text-sm text-[#870F16]">{message}</p>}
        {secret && <div className="mt-5 rounded-2xl border border-[#AA151B] p-5">
          <p className="text-sm font-extrabold text-[#AA151B]">Secreto de webhook · copiar ahora</p>
          <code className="mt-3 block break-all rounded-lg bg-[#FFFCF5] p-3 text-xs">{secret}</code>
          <button type="button" onClick={() => void copySecret()} className="mt-3 rounded-xl bg-[#AA151B] px-4 py-2.5 text-sm font-bold text-white">Copiar secreto</button>
        </div>}
        <form onSubmit={register} className="mt-7 grid gap-4 rounded-2xl border border-[#E8D9D4] p-5 md:grid-cols-2">
          <label className="text-sm font-bold">Vehículo Taxi aprobado
            <select value={vehicleId} onChange={(event) => { const id = event.target.value; setVehicleId(id); const vehicle = vehicles.find((item) => item.id === id); setTariffIds(tariffs.filter((tariff) => tariffMatchesVehicle(tariff, vehicle)).map((tariff) => tariff.id)); }} required className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3">
              {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.make} {vehicle.model} · {vehicle.plate_number} · {vehicle.service_province}</option>)}
            </select>
          </label>
          <label className="text-sm font-bold">Fabricante / gateway
            <select value={provider} onChange={(event) => setProvider(event.target.value)} className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3">
              <option value="spartan_titan">SPARTAN TITAN</option>
              <option value="taxitronic">Taxitronic</option>
              <option value="hale">HALE</option>
              <option value="other">Otro gateway compatible</option>
            </select>
          </label>
          <div className="text-sm font-bold md:col-span-2">
            Paquete completo de tarifas oficiales vigentes
            <div className="mt-2 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-[#E8D9D4] p-3">
              {tariffs.filter((tariff) => tariffMatchesVehicle(tariff, vehicles.find((vehicle) => vehicle.id === vehicleId))).map((tariff) => (
                <label key={tariff.id} className="flex items-start gap-3 rounded-lg bg-[#FFFCF5] p-3 text-sm font-medium">
                  <input type="checkbox" checked={tariffIds.includes(tariff.id)} onChange={(event) => setTariffIds((current) => event.target.checked ? [...current, tariff.id] : current.filter((id) => id !== tariff.id))} className="mt-1" />
                  <span>{tariff.province} · {tariff.jurisdiction_name} · {tariff.tariff_code} · {tariff.tariff_name}<span className="block text-xs font-normal text-[#64766f]">{tariff.effective_from}{tariff.effective_to ? " — " + tariff.effective_to : ""}</span></span>
                </label>
              ))}
              {tariffs.filter((tariff) => tariffMatchesVehicle(tariff, vehicles.find((vehicle) => vehicle.id === vehicleId))).length === 0 && <p className="text-xs font-normal text-[#870F16]">No hay tarifas activas y vigentes para esta zona. No se puede registrar un taxímetro hasta validar el paquete oficial.</p>}
            </div>
            <span className="mt-1 block text-xs font-normal text-[#64766f]">Se deben asignar juntas todas las tarifas activas del territorio. Cada lectura indicará qué código del paquete utilizó el taxímetro.</span>
          </div>
          <label className="text-sm font-bold md:col-span-2">Identificador único del dispositivo
            <input value={deviceId} onChange={(event) => setDeviceId(event.target.value)} minLength={3} maxLength={160} required className="mt-2 w-full rounded-xl border border-[#E8D9D4] bg-white px-4 py-3" placeholder="ID del fabricante o del gateway" />
          </label>
          <button type="submit" disabled={busy || vehicles.length === 0 || tariffs.filter((tariff) => tariffMatchesVehicle(tariff, vehicles.find((vehicle) => vehicle.id === vehicleId))).length === 0 || tariffIds.length !== tariffs.filter((tariff) => tariffMatchesVehicle(tariff, vehicles.find((vehicle) => vehicle.id === vehicleId))).length} className="rounded-xl bg-[#AA151B] px-5 py-3 font-extrabold text-white disabled:opacity-50 md:col-span-2">{busy ? "Guardando…" : "Registrar dispositivo con paquete de tarifas y generar secreto"}</button>
        </form>
        <div className="mt-8 rounded-2xl bg-[#FFFCF5] p-5">
          <h2 className="font-extrabold">Contrato de webhook TAXIYA</h2>
          <p className="mt-2 text-xs leading-5 text-[#64766f]">El gateway debe enviar X-TAXIYA-Device-Id, X-TAXIYA-Timestamp (Unix seconds) y X-TAXIYA-Signature (HMAC-SHA256 hexadecimal). La firma HMAC-SHA256 se calcula con el secreto, el timestamp Unix y el cuerpo HTTP original, unidos por un punto. El endpoint es /api/taximeter/webhook.</p>
          <p className="mt-2 text-xs leading-5 text-[#870F16]">Registrar un dispositivo no conecta físicamente el taxímetro. La compatibilidad y la transmisión real deben probarse con el fabricante o instalador autorizado, sin alterar la homologación ni los precintos.</p>
        </div>
        <div className="mt-8 border-t border-[#F2E7E3] pt-6">
          <h2 className="text-lg font-extrabold">Dispositivos registrados ({devices.length})</h2>
          {loading ? <p className="mt-3 text-sm">Cargando…</p> : devices.length === 0 ? <p className="mt-3 text-sm text-[#64766f]">Todavía no hay dispositivos.</p> : <div className="mt-4 space-y-3">
            {devices.map((device) => {
              const vehicle = vehicles.find((item) => item.id === device.vehicle_id);
              return <article key={device.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8D9D4] p-4">
                <div>
                  <p className="text-sm font-bold">{device.provider.toUpperCase()} · {device.device_id}</p>
                  <p className="mt-1 text-xs text-[#64766f]">{vehicle ? vehicle.make + " " + vehicle.model + " · " + vehicle.plate_number : "Vehículo " + device.vehicle_id}</p>
                  <p className="mt-1 text-xs text-[#64766f]">{device.is_active ? "Activo" : "Desactivado"} · {device.tariff_ids?.length || 0} tarifas asignadas{device.active_trip_id ? " · En viaje activo" : ""}</p>
                </div>
                {device.is_active && <button type="button" disabled={busy || Boolean(device.active_trip_id)} onClick={() => void disable(device.id)} className="rounded-lg border border-[#AA151B] px-3 py-2 text-xs font-bold text-[#AA151B] disabled:opacity-40">Desactivar</button>}
                {device.is_active && <div className="w-full rounded-xl bg-[#FFFCF5] p-4">
                  <p className="text-sm font-extrabold">Códigos exactos programados en este taxímetro</p>
                  <p className="mt-1 text-xs text-[#64766f]">Copia el código que aparece en el equipo o en el certificado de programación. No escribas T1/T2 por suposición.</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {device.tariff_ids.map((tariffId) => {
                      const tariff = tariffs.find((item) => item.id === tariffId);
                      const existingCode = device.tariff_codes?.find((item) => item.tariff_id === tariffId)?.provider_tariff_code || "";
                      return <label key={tariffId} className="text-xs font-semibold">{tariff ? tariff.tariff_code + " · " + tariff.tariff_name : "Tarifa " + tariffId}
                        <input value={codeInputs[device.id + ":" + tariffId] ?? existingCode} onChange={(event) => setCodeInputs((current) => ({ ...current, [device.id + ":" + tariffId]: event.target.value }))} maxLength={32} pattern="[A-Za-z0-9._-]+" placeholder="Código del fabricante" className="mt-1 w-full rounded-lg border border-[#E8D9D4] bg-white px-3 py-2" />
                      </label>;
                    })}
                  </div>
                  <button type="button" disabled={busy || device.tariff_ids.length === 0} onClick={() => void saveTariffCodes(device)} className="mt-3 rounded-lg bg-[#AA151B] px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Guardar correspondencia de códigos</button>
                </div>}
              </article>;
            })}
          </div>}
        </div>
      </section>
    </main>
  );
}
