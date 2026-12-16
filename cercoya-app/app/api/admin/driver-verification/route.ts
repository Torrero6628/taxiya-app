import { NextResponse } from "next/server";
import { DRIVER_REQUIRED_DOCUMENTS, REQUIRE_LOCAL_COMPLIANCE_REVIEW } from "@/lib/service-policy";

const BUCKET = "taxiya-driver-documents";
type User = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };

function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

function config() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admins = (process.env.TAXIYA_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!supabaseUrl || !anonKey || !serviceKey) return null;
  return { supabaseUrl, anonKey, serviceKey, admins };
}

async function authorize(request: Request) {
  const cfg = config();
  if (!cfg) return { error: "Admin verification is not configured.", status: 503 as const };
  if (cfg.admins.length === 0) return { error: "Set TAXIYA_ADMIN_EMAILS in the server environment before using the review panel.", status: 503 as const };
  const cookieHeader = request.headers.get("cookie") || "";
  const accessCookie = cookieHeader.split(";").map((part) => part.trim()).find((part) => part.startsWith("taxiya_access="));
  let token = "";
  try {
    token = accessCookie ? decodeURIComponent(accessCookie.slice("taxiya_access=".length)) : "";
  } catch {
    return { error: "Authentication required.", status: 401 as const };
  }
  if (!token) return { error: "Authentication required.", status: 401 as const };
  const response = await fetch(cfg.supabaseUrl + "/auth/v1/user", {
    headers: { apikey: cfg.anonKey, Authorization: "Bearer " + token },
    cache: "no-store",
  });
  if (!response.ok) return { error: "Invalid session.", status: 401 as const };
  const user = await response.json() as User;
  const email = user.email?.trim().toLowerCase();
  if (!user.id || !email || !(user.email_confirmed_at || user.confirmed_at) || !cfg.admins.includes(email)) {
    return { error: "Administrator access required.", status: 403 as const };
  }
  return { cfg, user };
}

async function signedUrl(cfg: NonNullable<ReturnType<typeof config>>, path: string) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(cfg.supabaseUrl + "/storage/v1/object/sign/" + BUCKET + "/" + encoded, {
    method: "POST",
    headers: {
      apikey: cfg.serviceKey,
      Authorization: "Bearer " + cfg.serviceKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ expiresIn: 900 }),
    cache: "no-store",
  });
  if (!response.ok) return null;
  const result = await response.json() as { signedURL?: string; signedUrl?: string };
  const url = result.signedURL || result.signedUrl;
  if (!url) return null;
  return url.startsWith("http") ? url : cfg.supabaseUrl + "/storage/v1" + (url.startsWith("/") ? url : "/" + url);
}

export async function GET(request: Request) {
  const access = await authorize(request);
  if ("error" in access && typeof access.error === "string") return fail(access.error, access.status ?? 500);
  const { cfg } = access;
  try {
    const vehiclesResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/vehicles?select=id,driver_id,service_type,make,model,plate_number,permit_reference,permit_holder_name,permit_issuing_authority,permit_valid_until,service_area,service_province,service_autonomous_community,verification_status,equipment_verification_status,wheelchair_accessible,wheelchair_ramp_or_lift,wheelchair_securement_space,foldable_wheelchair_storage,child_stroller_capacity,bicycle_capacity,sports_equipment_capacity,created_at&or=(verification_status.eq.pending,equipment_verification_status.eq.pending)&order=created_at.asc",
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!vehiclesResponse.ok) return fail("Could not load vehicles awaiting verification.", 502);
    const vehicles = await vehiclesResponse.json() as Array<Record<string, unknown> & { id: string; driver_id: string }>;
    if (vehicles.length === 0) return NextResponse.json({ vehicles: [], documents: [] }, { headers: { "Cache-Control": "no-store" } });

    const ids = vehicles.map((vehicle) => vehicle.id);
    const documentsResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/documents?select=id,owner_id,vehicle_id,document_type,storage_path,review_status,review_notes,reviewed_at,created_at,issued_on,expires_on,validity_type&vehicle_id=in.(" + ids.map(encodeURIComponent).join(",") + ")&order=created_at.desc",
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!documentsResponse.ok) return fail("Could not load verification documents.", 502);
    const documents = await documentsResponse.json() as Array<Record<string, unknown> & { storage_path: string | null }>;
    const withLinks = await Promise.all(documents.map(async (document) => ({
      ...document,
      signed_url: document.storage_path ? await signedUrl(cfg, document.storage_path) : null,
    })));
    return NextResponse.json({ vehicles, documents: withLinks }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not load the verification queue.", 500);
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request)) return fail("Cross-origin verification changes are not allowed.", 403);
  const access = await authorize(request);
  if ("error" in access && typeof access.error === "string") return fail(access.error, access.status ?? 500);
  const { cfg, user } = access;
  try {
    const body = await request.json() as {
      action?: string;
      document_id?: string;
      vehicle_id?: string;
      decision?: string;
      notes?: string;
      checklist?: { local_compliance_verified?: boolean; equipment_evidence_checked?: boolean };
    };
    const decision = body.decision;
    if (decision !== "approved" && decision !== "rejected" && decision !== "suspended") {
      return fail("Invalid review decision.", 400);
    }
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "";
    if (decision === "rejected" && notes.length < 5) {
      return fail("Provide a rejection reason of at least 5 characters.", 400);
    }

    if (body.action === "review_equipment") {
      if (!body.vehicle_id || !/^[0-9a-f-]{36}$/i.test(body.vehicle_id) || decision === "suspended") {
        return fail("Invalid equipment review request.", 400);
      }
      if (decision === "approved" && body.checklist?.equipment_evidence_checked !== true) {
        return fail("Confirm that the submitted photos show the declared equipment and its safe installation.", 409);
      }
      const vehicleResponse = await fetch(
        cfg.supabaseUrl + "/rest/v1/vehicles?select=id,driver_id,equipment_verification_status,wheelchair_accessible,wheelchair_ramp_or_lift,wheelchair_securement_space,foldable_wheelchair_storage,child_stroller_capacity,bicycle_capacity,sports_equipment_capacity&id=eq." + encodeURIComponent(body.vehicle_id),
        { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
      );
      if (!vehicleResponse.ok) return fail("Could not load vehicle equipment.", 502);
      const vehicles = await vehicleResponse.json() as Array<{id:string;driver_id:string;equipment_verification_status:string;wheelchair_accessible:boolean;wheelchair_ramp_or_lift:boolean;wheelchair_securement_space:boolean;foldable_wheelchair_storage:boolean;child_stroller_capacity:number;bicycle_capacity:number;sports_equipment_capacity:number}>;
      const vehicle = vehicles[0];
      if (!vehicle) return fail("Vehicle not found.", 404);
      if (vehicle.equipment_verification_status !== "pending") return fail("Equipment is not awaiting review.", 409);
      const claimsEquipment = vehicle.wheelchair_accessible || vehicle.wheelchair_ramp_or_lift || vehicle.wheelchair_securement_space ||
        vehicle.foldable_wheelchair_storage || vehicle.child_stroller_capacity > 0 || vehicle.bicycle_capacity > 0 || vehicle.sports_equipment_capacity > 0;
      if (!claimsEquipment) return fail("No special equipment is declared for this vehicle.", 409);
      if (decision === "approved") {
        const docsResponse = await fetch(
          cfg.supabaseUrl + "/rest/v1/documents?select=id,document_type,owner_id,storage_path,issued_on,expires_on,validity_type&vehicle_id=eq." + encodeURIComponent(vehicle.id) +
          "&owner_id=eq." + encodeURIComponent(vehicle.driver_id) + "&review_status=eq.approved&document_type=in.(vehicle_equipment_photo,wheelchair_equipment_photo)",
          { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
        );
        if (!docsResponse.ok) return fail("Could not verify equipment evidence.", 502);
        const docs = await docsResponse.json() as Array<{document_type:string;owner_id:string;storage_path:string|null}>;
        const valid = await Promise.all(docs.map(async doc => {
          const prefix = vehicle.driver_id + "/" + vehicle.id + "/";
          if (!doc.storage_path || !doc.storage_path.startsWith(prefix) || doc.storage_path.includes("..")) return false;
          return Boolean(await signedUrl(cfg, doc.storage_path));
        }));
        const hasGeneralPhoto = docs.some((doc,i)=>doc.document_type==="vehicle_equipment_photo" && doc.owner_id===vehicle.driver_id && valid[i]);
        const hasWheelchairPhoto = docs.some((doc,i)=>doc.document_type==="wheelchair_equipment_photo" && doc.owner_id===vehicle.driver_id && valid[i]);
        if (!hasGeneralPhoto) return fail("Approve at least one clear vehicle equipment photo before approval.", 409);
        if (vehicle.wheelchair_accessible && !hasWheelchairPhoto) return fail("Approve a photo showing the wheelchair ramp or lift and securement area before approval.", 409);
        if (vehicle.wheelchair_accessible && !(vehicle.wheelchair_ramp_or_lift && vehicle.wheelchair_securement_space)) {
          return fail("Wheelchair accessibility requires a declared ramp or lift and securement space.", 409);
        }
      }
      const update = await fetch(
        cfg.supabaseUrl + "/rest/v1/vehicles?id=eq." + encodeURIComponent(vehicle.id) + "&equipment_verification_status=eq.pending",
        {
          method: "PATCH",
          headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json", Prefer: "return=representation" },
          body: JSON.stringify({
            equipment_verification_status: decision === "approved" ? "verified" : "rejected",
            equipment_verified_at: decision === "approved" ? new Date().toISOString() : null,
            equipment_verified_by: decision === "approved" ? user.id : null,
            equipment_verification_notes: notes || null,
            is_online: false,
            is_available: false,
            updated_at: new Date().toISOString(),
          }),
          cache: "no-store",
        },
      );
      if (!update.ok) return fail("Could not save equipment verification.", 502);
      const rows = await update.json() as Array<{id:string;equipment_verification_status:string}>;
      if (!rows.length) return fail("Equipment review was already completed.", 409);
      return NextResponse.json({ reviewed: true, equipment: rows[0] });
    }

    if (body.action === "review_document") {
      if (!body.document_id || !/^[0-9a-f-]{36}$/i.test(body.document_id) || decision === "suspended") {
        return fail("Invalid document review request.", 400);
      }
      const documentResponse = await fetch(
        cfg.supabaseUrl + "/rest/v1/documents?select=id,owner_id,vehicle_id,storage_path,document_type,expires_on,validity_type&id=eq." + encodeURIComponent(body.document_id),
        { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
      );
      if (!documentResponse.ok) return fail("Could not verify the submitted document.", 502);
      const documentRows = await documentResponse.json() as Array<{ id: string; owner_id: string; vehicle_id: string; storage_path: string | null; document_type: string; expires_on: string | null; validity_type: "fixed" | "indefinite" }>;
      const document = documentRows[0];
      if (!document || !document.storage_path) return fail("Document record or stored file not found.", 404);
      if (decision === "approved") {
        const expiryRequired = ["driving_license", "insurance", "itv"].includes(document.document_type) ||
          (["taxi_license", "vtc_authorization"].includes(document.document_type) && document.validity_type !== "indefinite");
        if ((expiryRequired && !document.expires_on) ||
            (document.expires_on !== null && document.expires_on < new Date().toISOString().slice(0, 10)) ||
            (document.validity_type === "indefinite" && !["taxi_license", "vtc_authorization"].includes(document.document_type))) {
          return fail("This document has no valid current expiry declaration. Update and resubmit it before approval.", 409);
        }
      }
      const ownerVehicleResponse = await fetch(
        cfg.supabaseUrl + "/rest/v1/vehicles?select=id,driver_id&id=eq." + encodeURIComponent(document.vehicle_id),
        { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
      );
      if (!ownerVehicleResponse.ok) return fail("Could not verify document ownership.", 502);
      const ownerVehicles = await ownerVehicleResponse.json() as Array<{ id: string; driver_id: string }>;
      if (!ownerVehicles[0] || ownerVehicles[0].driver_id !== document.owner_id) {
        return fail("Document owner does not match the vehicle owner.", 409);
      }
      const expectedPrefix = document.owner_id + "/" + document.vehicle_id + "/";
      if (!document.storage_path.startsWith(expectedPrefix) || document.storage_path.includes("..")) {
        return fail("Document storage path does not match its owner and vehicle.", 409);
      }
      if (!(await signedUrl(cfg, document.storage_path))) {
        return fail("The uploaded file is missing from private storage; it cannot be approved.", 409);
      }

      const update = await fetch(
        cfg.supabaseUrl + "/rest/v1/documents?id=eq." + encodeURIComponent(body.document_id) + "&review_status=eq.pending&owner_id=eq." + encodeURIComponent(document.owner_id) + "&vehicle_id=eq." + encodeURIComponent(document.vehicle_id),
        {
          method: "PATCH",
          headers: {
            apikey: cfg.serviceKey,
            Authorization: "Bearer " + cfg.serviceKey,
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({ review_status: decision, review_notes: notes || null, reviewed_at: new Date().toISOString(), reviewed_by: user.id }),
          cache: "no-store",
        },
      );
      if (!update.ok) return fail("Could not save document review.", 502);
      const rows = await update.json() as Array<{ id: string }>;
      if (rows.length === 0) return fail("This document has already been reviewed.", 409);
      return NextResponse.json({ reviewed: true });
    }

    if (body.action === "review_vehicle") {
      if (!body.vehicle_id || !/^[0-9a-f-]{36}$/i.test(body.vehicle_id)) return fail("Invalid vehicle review request.", 400);
      const vehicleResponse = await fetch(
        cfg.supabaseUrl + "/rest/v1/vehicles?select=id,driver_id,service_type,verification_status,permit_reference,permit_holder_name,permit_issuing_authority,permit_valid_until,service_area,service_province,service_autonomous_community&id=eq." + encodeURIComponent(body.vehicle_id),
        { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
      );
      if (!vehicleResponse.ok) return fail("Could not load vehicle.", 502);
      const vehicles = await vehicleResponse.json() as Array<{ id: string; driver_id: string; service_type: string; permit_reference: string | null; permit_holder_name: string | null; permit_issuing_authority: string | null; permit_valid_until: string | null; service_area: string | null; service_province: string | null; service_autonomous_community: string | null }>;
      const vehicle = vehicles[0];
      if (!vehicle) return fail("Vehicle not found.", 404);

      const requiredDocumentTypes = vehicle.service_type === "taxi"
        ? [...DRIVER_REQUIRED_DOCUMENTS.taxi]
        : vehicle.service_type === "vtc"
          ? [...DRIVER_REQUIRED_DOCUMENTS.vtc]
          : null;
      if (!requiredDocumentTypes) return fail("Unknown vehicle service type.", 400);
      let verifiedPermitExpiry = vehicle.permit_valid_until;
      if (decision === "approved") {
        const requiredPermitFields = [vehicle.permit_reference, vehicle.permit_holder_name, vehicle.permit_issuing_authority, vehicle.service_area, vehicle.service_province, vehicle.service_autonomous_community];
        if (requiredPermitFields.some((value) => typeof value !== "string" || value.trim().length === 0)) {
          return fail("Complete the Spanish permit declaration before approving this vehicle.", 409);
        }
        if (REQUIRE_LOCAL_COMPLIANCE_REVIEW && body.checklist?.local_compliance_verified !== true) {
          return fail("Confirm that the applicable province-specific requirements have been checked.", 409);
        }
        const documentsResponse = await fetch(
          cfg.supabaseUrl + "/rest/v1/documents?select=id,document_type,owner_id,storage_path,issued_on,expires_on,validity_type&vehicle_id=eq." + encodeURIComponent(vehicle.id) +
            "&review_status=eq.approved&owner_id=eq." + encodeURIComponent(vehicle.driver_id),
          { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
        );
        if (!documentsResponse.ok) return fail("Could not verify approved vehicle documents.", 502);
        const approvedDocuments = await documentsResponse.json() as Array<{ id: string; document_type: string; owner_id: string; storage_path: string | null; issued_on: string | null; expires_on: string | null; validity_type: "fixed" | "indefinite" }>;
        const validApprovedDocuments = await Promise.all(approvedDocuments.map(async (document) => {
          const expectedPrefix = vehicle.driver_id + "/" + vehicle.id + "/";
          if (!document.storage_path || !document.storage_path.startsWith(expectedPrefix) || document.storage_path.includes("..")) return false;
          return Boolean(await signedUrl(cfg, document.storage_path));
        }));
        const missingTypes = requiredDocumentTypes.filter((type) => !approvedDocuments.some((document, index) =>
          document.document_type === type && document.owner_id === vehicle.driver_id && validApprovedDocuments[index]
        ));
        if (missingTypes.length > 0) {
          return fail("Approve all required documents first: " + missingTypes.join(", "), 409);
        }
        const permitDocumentType = vehicle.service_type === "taxi" ? "taxi_license" : "vtc_authorization";
        const permitDocument = approvedDocuments.find((document) => document.document_type === permitDocumentType && document.owner_id === vehicle.driver_id);
        if (!permitDocument || !permitDocument.issued_on) {
          return fail("The approved Taxi/VTC permit must include its official issue date.", 409);
        }
        verifiedPermitExpiry = permitDocument.expires_on;
        const permitIsIndefinite = permitDocument.validity_type === "indefinite";
        if ((!permitIsIndefinite && (!permitDocument.expires_on || permitDocument.expires_on < new Date().toISOString().slice(0, 10))) ||
            (permitIsIndefinite && permitDocument.expires_on !== null)) {
          return fail("The Taxi/VTC permit validity dates are missing or expired.", 409);
        }
        const authorizationResponse = await fetch(
          cfg.supabaseUrl + "/rest/v1/vehicle_authorizations?on_conflict=vehicle_id",
          {
            method: "POST",
            headers: {
              apikey: cfg.serviceKey,
              Authorization: "Bearer " + cfg.serviceKey,
              "Content-Type": "application/json",
              Prefer: "resolution=merge-duplicates,return=representation",
            },
            body: JSON.stringify({
              vehicle_id: vehicle.id,
              owner_id: vehicle.driver_id,
              document_id: permitDocument.id,
              service_type: vehicle.service_type,
              numero_autorizacion: vehicle.permit_reference,
              organismo_emisor: vehicle.permit_issuing_authority,
              municipio: vehicle.service_area,
              provincia: vehicle.service_province,
              comunidad_autonoma: vehicle.service_autonomous_community,
              fecha_expedicion: permitDocument.issued_on,
              fecha_caducidad: permitDocument.expires_on,
              validity_type: permitDocument.validity_type,
              review_status: "approved",
              reviewed_by: user.id,
              reviewed_at: new Date().toISOString(),
              review_notes: notes || null,
              updated_at: new Date().toISOString(),
            }),
            cache: "no-store",
          },
        );
        if (!authorizationResponse.ok) return fail("Could not save the verified Taxi/VTC authorization record.", 502);
      }

      const update = await fetch(
        cfg.supabaseUrl + "/rest/v1/vehicles?id=eq." + encodeURIComponent(vehicle.id),
        {
          method: "PATCH",
          headers: {
            apikey: cfg.serviceKey,
            Authorization: "Bearer " + cfg.serviceKey,
            "Content-Type": "application/json",
            Prefer: "return=representation",
          },
          body: JSON.stringify({
            verification_status: decision,
            permit_valid_until: decision === "approved" ? verifiedPermitExpiry : vehicle.permit_valid_until,
            is_online: false,
            is_available: false,
            verified_by: user.id,
            verified_at: new Date().toISOString(),
            verification_notes: notes || null,
            verification_checklist: decision === "approved"
              ? { required_document_types: requiredDocumentTypes, local_compliance_verified: true }
              : {},
            updated_at: new Date().toISOString(),
          }),
          cache: "no-store",
        },
      );
      if (!update.ok) return fail("Could not update vehicle verification.", 502);
      const rows = await update.json() as Array<{ id: string; verification_status: string }>;
      if (rows.length === 0) return fail("Vehicle status was not updated.", 404);
      return NextResponse.json({ reviewed: true, vehicle: rows[0] });
    }

    return fail("Unknown review action.", 400);
  } catch {
    return fail("Could not save the verification decision.", 500);
  }
}
