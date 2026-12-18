/** The live vehicle_authorizations table is the authoritative permit record. */
export type VehiclePermitDeclaration = {
  id: string;
  driver_id: string;
  service_type: string;
  verification_status: string;
  permit_reference: string | null;
  service_province: string | null;
};

export type ApprovedPermitDocument = {
  id: string;
  owner_id: string;
  vehicle_id: string;
  document_type: string;
  storage_path: string | null;
  issued_on?: string | null;
  expires_on?: string | null;
  validity_type?: string | null;
};

export type OfficialAuthorization = {
  vehicle_id: string;
  owner_id: string;
  document_id: string;
  service_type: "taxi" | "vtc";
  numero_autorizacion: string;
  organismo_emisor: string;
  municipio: string;
  provincia: string;
  comunidad_autonoma: string;
  fecha_expedicion: string;
  fecha_caducidad: string | null;
  validity_type: "fixed" | "indefinite";
};

export type StoredAuthorization = OfficialAuthorization & {
  id: string;
  review_status: string;
  updated_at: string;
};

export const AUTHORIZATION_SELECT = "id,vehicle_id,owner_id,document_id,service_type,numero_autorizacion,organismo_emisor,municipio,provincia,comunidad_autonoma,fecha_expedicion,fecha_caducidad,validity_type,review_status,updated_at";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function todayInSpain() {
  const values = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date());
  const part = (name: string) => values.find((value) => value.type === name)?.value;
  return part("year") + "-" + part("month") + "-" + part("day");
}

function date(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function readText(value: unknown, max: number) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
}

function normalize(value: string) { return value.trim().normalize("NFC").toLocaleLowerCase("es"); }

export function buildOfficialAuthorization(
  input: unknown,
  vehicle: VehiclePermitDeclaration,
  documents: ApprovedPermitDocument[],
  today: string,
): { record: OfficialAuthorization; holderName: string; holderIsOther: boolean } | { error: string } {
  if (!input || typeof input !== "object") return { error: "Transcribe and verify the official Taxi/VTC authorization from the permit scan." };
  const form = input as Record<string, unknown>;
  if (vehicle.service_type !== "taxi" && vehicle.service_type !== "vtc") return { error: "Unknown vehicle service type." };
  const number = readText(form.numero_autorizacion, 160);
  const authority = readText(form.organismo_emisor, 200);
  const municipality = readText(form.municipio, 120);
  const province = readText(form.provincia, 120);
  const community = readText(form.comunidad_autonoma, 120);
  const holder = readText(form.holder_name, 200);
  if (!number || !authority || !municipality || !province || !community || !holder ||
      !vehicle.permit_reference || !vehicle.service_province) {
    return { error: "Complete every official permit field and the licence holder name." };
  }
  if (normalize(number) !== normalize(vehicle.permit_reference) || normalize(province) !== normalize(vehicle.service_province)) {
    return { error: "The official permit number or province does not match the vehicle declaration." };
  }
  if (form.holder_relation !== "driver" && form.holder_relation !== "other") {
    return { error: "Explicitly verify whether the permit holder is the driver or another person." };
  }
  if (typeof form.document_id !== "string" || !uuid.test(form.document_id)) return { error: "Select the approved official permit scan." };
  const document = documents.find((doc) => doc.id === form.document_id &&
    doc.owner_id === vehicle.driver_id && doc.vehicle_id === vehicle.id &&
    doc.document_type === (vehicle.service_type === "taxi" ? "taxi_license" : "vtc_authorization"));
  if (!document) return { error: "The official permit scan must be approved and belong to this driver, vehicle and service type." };
  if (!date(form.fecha_expedicion) || form.fecha_expedicion > today ||
      (document.issued_on && document.issued_on !== form.fecha_expedicion)) {
    return { error: "The issue date must be valid and match the permit scan." };
  }
  const validity = form.validity_type;
  const expiry = form.fecha_caducidad === "" || form.fecha_caducidad === null ? null : form.fecha_caducidad;
  if (validity !== document.validity_type ||
      (validity === "fixed" && (!date(expiry) || expiry < today || expiry < form.fecha_expedicion || expiry !== document.expires_on)) ||
      (validity === "indefinite" && (expiry !== null || document.expires_on !== null)) ||
      (validity !== "fixed" && validity !== "indefinite")) {
    return { error: "Permit validity and expiry must match the approved scan; expired or inconsistent permits cannot be approved." };
  }
  return {
    holderName: holder,
    holderIsOther: form.holder_relation === "other",
    record: {
      vehicle_id: vehicle.id, owner_id: vehicle.driver_id, document_id: form.document_id,
      service_type: vehicle.service_type, numero_autorizacion: number, organismo_emisor: authority,
      municipio: municipality, provincia: province, comunidad_autonoma: community,
      fecha_expedicion: form.fecha_expedicion, fecha_caducidad: expiry as string | null, validity_type: validity,
    },
  };
}

export function sameOfficialAuthorization(existing: StoredAuthorization, proposed: OfficialAuthorization) {
  return (Object.keys(proposed) as Array<keyof OfficialAuthorization>).every((key) => proposed[key] === existing[key]);
}
