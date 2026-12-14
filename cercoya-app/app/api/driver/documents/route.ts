import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";

const BUCKET = "taxiya-driver-documents";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MIME_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
const DOCUMENT_TYPES = new Set([
  "driver_identity",
  "driving_license",
  "taxi_license",
  "vtc_authorization",
  "vehicle_registration",
  "insurance",
  "itv",
  "other",
]);

type AuthenticatedUser = { id: string; email?: string };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function config() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) return null;
  return { supabaseUrl, anonKey, serviceKey };
}

async function authenticate(request: Request, cfg: NonNullable<ReturnType<typeof config>>) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return null;
  const response = await fetch(cfg.supabaseUrl + "/auth/v1/user", {
    headers: { apikey: cfg.anonKey, Authorization: "Bearer " + token },
    cache: "no-store",
  });
  if (!response.ok) return null;
  const user = await response.json() as AuthenticatedUser;
  return user.id ? user : null;
}

function validFileSignature(bytes: Uint8Array, mime: string) {
  if (mime === "application/pdf") return bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v);
  if (mime === "image/webp") return bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

function extensionFor(mime: string) {
  return mime === "application/pdf" ? "pdf" :
    mime === "image/jpeg" ? "jpg" :
    mime === "image/png" ? "png" : "webp";
}

export async function GET(request: Request) {
  const cfg = config();
  if (!cfg) return fail("Document service is not configured.", 503);
  try {
    const user = await authenticate(request, cfg);
    if (!user) return fail("Authentication required.", 401);

    const profileResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/profiles?select=role&id=eq." + encodeURIComponent(user.id),
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!profileResponse.ok) return fail("Could not verify driver profile.", 502);
    const profiles = await profileResponse.json() as Array<{ role: string }>;
    if (profiles[0]?.role !== "driver") return fail("Driver account required.", 403);

    const [vehiclesResponse, documentsResponse, authorizationsResponse] = await Promise.all([
      fetch(cfg.supabaseUrl + "/rest/v1/vehicles?select=id,service_type,make,model,plate_number,verification_status&driver_id=eq." + encodeURIComponent(user.id) + "&order=created_at.desc", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
      fetch(cfg.supabaseUrl + "/rest/v1/documents?select=id,vehicle_id,document_type,review_status,review_notes,reviewed_at,created_at&owner_id=eq." + encodeURIComponent(user.id) + "&order=created_at.desc", {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
      fetch(cfg.supabaseUrl + "/rest/v1/vehicle_authorizations?select=id,vehicle_id,service_type,numero_autorizacion,organismo_emisor,municipio,provincia,comunidad_autonoma,fecha_expedicion,fecha_caducidad,review_status,review_notes&owner_id=eq." + encodeURIComponent(user.id), {
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store",
      }),
    ]);
    if (!vehiclesResponse.ok || !documentsResponse.ok || !authorizationsResponse.ok) return fail("Could not load driver documents.", 502);
    const [vehicles, documents, authorizations] = await Promise.all([
      vehiclesResponse.json(), documentsResponse.json(), authorizationsResponse.json(),
    ]);
    return NextResponse.json({ vehicles, documents, authorizations }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not load driver documents.", 500);
  }
}

export async function POST(request: Request) {
  const cfg = config();
  if (!cfg) return fail("Document service is not configured.", 503);

  try {
    const user = await authenticate(request, cfg);
    if (!user) return fail("Authentication required.", 401);

    const form = await request.formData();
    const file = form.get("file");
    const vehicleId = String(form.get("vehicle_id") || "");
    const documentType = String(form.get("document_type") || "");
    if (!(file instanceof File) || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(vehicleId) ||
        !DOCUMENT_TYPES.has(documentType)) {
      return fail("Choose a vehicle, document type and file.", 400);
    }
    if (file.size < 1 || file.size > MAX_FILE_SIZE || !MIME_TYPES.has(file.type)) {
      return fail("Use a PDF, JPG, PNG or WebP file up to 10 MB.", 400);
    }

    const profileResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/profiles?select=role&id=eq." + encodeURIComponent(user.id),
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!profileResponse.ok) return fail("Could not verify driver profile.", 502);
    const profiles = await profileResponse.json() as Array<{ role: string }>;
    if (profiles[0]?.role !== "driver") return fail("Driver account required.", 403);

    const vehicleResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/vehicles?select=id,service_type,verification_status&id=eq." + encodeURIComponent(vehicleId) + "&driver_id=eq." + encodeURIComponent(user.id),
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!vehicleResponse.ok) return fail("Could not verify vehicle ownership.", 502);
    const vehicles = await vehicleResponse.json() as Array<{ id: string; service_type: string }>;
    const vehicle = vehicles[0];
    if (!vehicle) return fail("This vehicle does not belong to your account.", 404);
    if ((documentType === "taxi_license" && vehicle.service_type !== "taxi") ||
        (documentType === "vtc_authorization" && vehicle.service_type !== "vtc")) {
      return fail("The selected permit document does not match this vehicle's service type.", 400);
    }

    const isAuthorizationDocument = documentType === "taxi_license" || documentType === "vtc_authorization";
    const authorization = isAuthorizationDocument ? {
      numero_autorizacion: String(form.get("numero_autorizacion") || "").trim(),
      organismo_emisor: String(form.get("organismo_emisor") || "").trim(),
      municipio: String(form.get("municipio") || "").trim(),
      provincia: String(form.get("provincia") || "").trim(),
      comunidad_autonoma: String(form.get("comunidad_autonoma") || "").trim(),
      fecha_expedicion: String(form.get("fecha_expedicion") || "").trim(),
      fecha_caducidad: String(form.get("fecha_caducidad") || "").trim(),
    } : null;
    if (authorization) {
      const fields = [
        authorization.numero_autorizacion, authorization.organismo_emisor,
        authorization.municipio, authorization.provincia, authorization.comunidad_autonoma,
      ];
      if (fields.some((value) => !value) ||
          authorization.numero_autorizacion.length > 160 ||
          authorization.organismo_emisor.length > 200 ||
          authorization.municipio.length > 120 ||
          authorization.provincia.length > 120 ||
          authorization.comunidad_autonoma.length > 120 ||
          !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(authorization.fecha_expedicion) ||
          (authorization.fecha_caducidad && !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(authorization.fecha_caducidad))) {
        return fail("Complete todos los campos de la autorización en español, tal como aparecen en el documento oficial.", 400);
      }
      const issuedAt = Date.parse(authorization.fecha_expedicion + "T00:00:00.000Z");
      const expiresAt = authorization.fecha_caducidad ? Date.parse(authorization.fecha_caducidad + "T00:00:00.000Z") : null;
      if (!Number.isFinite(issuedAt) ||
          new Date(issuedAt).toISOString().slice(0, 10) !== authorization.fecha_expedicion ||
          (expiresAt !== null && (!Number.isFinite(expiresAt) ||
            new Date(expiresAt).toISOString().slice(0, 10) !== authorization.fecha_caducidad ||
            expiresAt < issuedAt))) {
        return fail("Compruebe las fechas de expedición y caducidad.", 400);
      }
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validFileSignature(bytes, file.type)) return fail("The file contents do not match the selected file format.", 400);

    const storagePath = user.id + "/" + vehicleId + "/" + documentType + "/" + randomUUID() + "." + extensionFor(file.type);
    const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");
    const upload = await fetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET + "/" + encodedPath, {
      method: "POST",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: "Bearer " + cfg.serviceKey,
        "Content-Type": file.type,
        "x-upsert": "false",
      },
      body: new Blob([bytes], { type: file.type }),
      cache: "no-store",
    });
    if (!upload.ok) return fail("Secure document upload failed.", 502);

    const vehicleUpdate = await fetch(
      cfg.supabaseUrl + "/rest/v1/vehicles?id=eq." + encodeURIComponent(vehicleId) + "&driver_id=eq." + encodeURIComponent(user.id),
      {
        method: "PATCH",
        headers: {
          apikey: cfg.serviceKey,
          Authorization: "Bearer " + cfg.serviceKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ verification_status: "pending", is_online: false, is_available: false, verified_by: null, verified_at: null, verification_notes: "New documents submitted; re-verification required.", verification_checklist: {}, updated_at: new Date().toISOString() }),
        cache: "no-store",
      },
    );
    if (!vehicleUpdate.ok) {
      await fetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET, {
        method: "DELETE",
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [storagePath] }),
        cache: "no-store",
      }).catch(() => undefined);
      return fail("Could not secure the vehicle for re-verification. The uploaded file was discarded.", 502);
    }

    const record = await fetch(cfg.supabaseUrl + "/rest/v1/documents", {
      method: "POST",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: "Bearer " + cfg.serviceKey,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        owner_id: user.id,
        vehicle_id: vehicleId,
        document_type: documentType,
        storage_path: storagePath,
        review_status: "pending",
      }),
      cache: "no-store",
    });
    if (!record.ok) {
      await fetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET, {
        method: "DELETE",
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ prefixes: [storagePath] }),
        cache: "no-store",
      }).catch(() => undefined);
      return fail("The file was uploaded, but its review record could not be saved.", 502);
    }

    const rows = await record.json() as Array<{ id: string; review_status: string }>;
    const savedDocument = rows[0];
    if (authorization && savedDocument?.id) {
      const authorizationResponse = await fetch(cfg.supabaseUrl + "/rest/v1/vehicle_authorizations?on_conflict=vehicle_id", {
        method: "POST",
        headers: {
          apikey: cfg.serviceKey,
          Authorization: "Bearer " + cfg.serviceKey,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          vehicle_id: vehicleId,
          owner_id: user.id,
          document_id: savedDocument.id,
          service_type: vehicle.service_type,
          ...authorization,
          fecha_caducidad: authorization.fecha_caducidad || null,
          review_status: "pending",
          reviewed_by: null,
          reviewed_at: null,
          review_notes: null,
          updated_at: new Date().toISOString(),
        }),
        cache: "no-store",
      });
      if (!authorizationResponse.ok) {
        await fetch(cfg.supabaseUrl + "/rest/v1/documents?id=eq." + encodeURIComponent(savedDocument.id), {
          method: "DELETE",
          headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey },
          cache: "no-store",
        }).catch(() => undefined);
        await fetch(cfg.supabaseUrl + "/storage/v1/object/" + BUCKET, {
          method: "DELETE",
          headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
          body: JSON.stringify({ prefixes: [storagePath] }),
          cache: "no-store",
        }).catch(() => undefined);
        return fail("No se pudieron guardar los datos de la autorización. Vuelva a intentarlo.", 502);
      }
    }
    return NextResponse.json({ uploaded: true, document: savedDocument || null }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not process the document upload.", 500);
  }
}
