import { NextResponse } from "next/server";
import { DOCUMENTS_REQUIRING_EXPIRY, DRIVER_REQUIRED_DOCUMENTS, LICENCE_HOLDER_DOCUMENTS, REQUIRE_LOCAL_COMPLIANCE_REVIEW } from "@/lib/service-policy";

import { AUTHORIZATION_SELECT, buildOfficialAuthorization, sameOfficialAuthorization, todayInSpain, type VehiclePermitDeclaration, type ApprovedPermitDocument, type OfficialAuthorization, type StoredAuthorization } from "@/lib/vehicle-authorization";

const BUCKET = "taxiya-driver-documents";
type User = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };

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
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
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
      cfg.supabaseUrl + "/rest/v1/vehicles?select=id,driver_id,service_type,make,model,plate_number,permit_reference,service_province,verification_status,created_at&verification_status=eq.pending&order=created_at.asc",
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!vehiclesResponse.ok) return fail("Could not load vehicles awaiting verification.", 502);
    const vehicles = await vehiclesResponse.json() as Array<Record<string, unknown> & { id: string; driver_id: string }>;
    if (vehicles.length === 0) return NextResponse.json({ vehicles: [], documents: [], authorizations: [] }, { headers: { "Cache-Control": "no-store" } });

    const ids = vehicles.map((vehicle) => vehicle.id);
    const authorizationResponse = await fetch(
      cfg.supabaseUrl + "/rest/v1/vehicle_authorizations?select=" + AUTHORIZATION_SELECT + "&vehicle_id=in.(" + ids.map(encodeURIComponent).join(",") + ")",
      { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
    );
    if (!authorizationResponse.ok) return fail("Could not load official vehicle authorizations.", 502);
    const authorizations = await authorizationResponse.json() as StoredAuthorization[];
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
    return NextResponse.json({ vehicles, documents: withLinks, authorizations }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("Could not load the verification queue.", 500);
  }
}

export async function POST(request: Request) {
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
      checklist?: { local_compliance_verified?: boolean };
      authorization?: unknown;
      authorization_id?: string;
      authorization_updated_at?: string;
      replacement_reference?: string;
    };
    if (body.action === "begin_permit_replacement") {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const reason = typeof body.notes === "string" ? body.notes.trim() : "";
      const reference = typeof body.replacement_reference === "string" ? body.replacement_reference.trim() : "";
      const timestamp = body.authorization_updated_at;
      if (typeof body.vehicle_id !== "string" || !uuid.test(body.vehicle_id)
        || typeof body.authorization_id !== "string" || !uuid.test(body.authorization_id)
        || typeof timestamp !== "string" || !Number.isFinite(Date.parse(timestamp))
        || reference.length < 1 || reference.length > 160 || reason.length < 5 || reason.length > 1000) {
        return fail("Provide the original permit version, replacement reference and reason.", 400);
      }
      const result = await fetch(cfg.supabaseUrl + "/rest/v1/rpc/begin_vehicle_permit_replacement", {
        method: "POST",
        headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ p_vehicle_id: body.vehicle_id, p_authorization_id: body.authorization_id,
          p_expected_updated_at: timestamp, p_declared_reference: reference, p_reason: reason, p_admin_id: user.id }),
        cache: "no-store",
      });
      if (!result.ok) {
        const problem = await result.json().catch(() => null) as { code?: string; message?: string } | null;
        if (problem?.code === "42501") return fail("Administrator permission required.", 403);
        if (problem?.code === "P0001") return fail("Permit replacement refused: refresh verification and check active trips.", 409);
        return fail("Permit replacement could not be initiated.", 502);
      }
      return NextResponse.json({ replacement_started: true, verification_status: "pending" }, { headers: { "Cache-Control": "no-store" } });
    }
    const decision = body.decision;
    if (decision !== "approved" && decision !== "rejected" && decision !== "suspended") {
      return fail("Invalid review decision.", 400);
    }
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : "";
    if (decision === "rejected" && notes.length < 5) {
      return fail("Provide a rejection reason of at least 5 characters.", 400);
    }

    if (body.action === "review_document") {
      if (!body.document_id || !/^[0-9a-f-]{36}$/i.test(body.document_id) || decision === "suspended") {
        return fail("Invalid document review request.", 400);
      }
      const documentResponse = await fetch(
        cfg.supabaseUrl + "/rest/v1/documents?select=id,owner_id,vehicle_id,storage_path&id=eq." + encodeURIComponent(body.document_id),
        { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
      );
      if (!documentResponse.ok) return fail("Could not verify the submitted document.", 502);
      const documentRows = await documentResponse.json() as Array<{ id: string; owner_id: string; vehicle_id: string; storage_path: string | null }>;
      const document = documentRows[0];
      if (!document || !document.storage_path) return fail("Document record or stored file not found.", 404);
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
        cfg.supabaseUrl + "/rest/v1/vehicles?select=id,driver_id,service_type,verification_status,permit_reference,service_province&id=eq." + encodeURIComponent(body.vehicle_id),
        { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
      );
      if (!vehicleResponse.ok) return fail("Could not load vehicle.", 502);
      const vehicles = await vehicleResponse.json() as VehiclePermitDeclaration[];
      const vehicle = vehicles[0];
      if (!vehicle) return fail("Vehicle not found.", 404);

      const requiredDocumentTypes = vehicle.service_type === "taxi"
        ? [...DRIVER_REQUIRED_DOCUMENTS.taxi]
        : vehicle.service_type === "vtc"
          ? [...DRIVER_REQUIRED_DOCUMENTS.vtc]
          : null;
      if (!requiredDocumentTypes) return fail("Unknown vehicle service type.", 400);
      let verifiedPermit: { record: OfficialAuthorization; holderName: string; holderIsOther: boolean } | null = null;
      let authorizationId: string | null = null;
      if (decision === "approved") {
        if (vehicle.verification_status !== "pending") return fail("Only a pending vehicle may be approved.", 409);
        if (REQUIRE_LOCAL_COMPLIANCE_REVIEW && body.checklist?.local_compliance_verified !== true) {
          return fail("Confirm that the applicable province-specific requirements have been checked.", 409);
        }
        const documentsResponse = await fetch(
          cfg.supabaseUrl + "/rest/v1/documents?select=document_type,id,owner_id,vehicle_id,storage_path,issued_on,expires_on,validity_type&vehicle_id=eq." + encodeURIComponent(vehicle.id) +
            "&review_status=eq.approved&owner_id=eq." + encodeURIComponent(vehicle.driver_id),
          { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
        );
        if (!documentsResponse.ok) return fail("Could not verify approved vehicle documents.", 502);
        const approvedDocuments = await documentsResponse.json() as ApprovedPermitDocument[];
        const today = todayInSpain();
        const needsExpiry = (type: string) => (DOCUMENTS_REQUIRING_EXPIRY as readonly string[]).includes(type);
        const isCurrent = (document: ApprovedPermitDocument) =>
          !needsExpiry(document.document_type) ||
          (document.validity_type === "fixed" && Boolean(document.expires_on && document.expires_on >= today));
        const expiredTypes = requiredDocumentTypes.filter((type) =>
          needsExpiry(type) &&
          approvedDocuments.some((document) => document.document_type === type) &&
          !approvedDocuments.some((document) => document.document_type === type && isCurrent(document)));
        if (expiredTypes.length > 0) {
          return fail("These documents are expired or have no expiry date: " + expiredTypes.join(", "), 409);
        }
        const validApprovedDocuments = (await Promise.all(approvedDocuments.map(async (document) => {
          const expectedPrefix = vehicle.driver_id + "/" + vehicle.id + "/";
          if (document.owner_id !== vehicle.driver_id || document.vehicle_id !== vehicle.id ||
              !document.storage_path || !document.storage_path.startsWith(expectedPrefix) || document.storage_path.includes("..") || !isCurrent(document)) return null;
          return await signedUrl(cfg, document.storage_path) ? document : null;
        }))).filter((document): document is ApprovedPermitDocument => document !== null);
        const missingTypes = requiredDocumentTypes.filter((type) => !validApprovedDocuments.some((document) => document.document_type === type));
        if (missingTypes.length > 0) return fail("Approve all required documents first: " + missingTypes.join(", "), 409);

        const official = buildOfficialAuthorization(body.authorization, vehicle, validApprovedDocuments, today);
        if ("error" in official) return fail(official.error, 409);
        if (official.holderIsOther) {
          const missingHolder = LICENCE_HOLDER_DOCUMENTS.filter((type) => !validApprovedDocuments.some((document) => document.document_type === type));
          if (missingHolder.length > 0) return fail("The licence is registered to another person. Approve these documents first: " + missingHolder.join(", "), 409);
        }
        verifiedPermit = official;

        // Only a trusted, authenticated administrator can store a permit reviewed against its private scan.
        // Never derive this approval or the legal holder from user-editable signup metadata.
        const existingResponse = await fetch(
          cfg.supabaseUrl + "/rest/v1/vehicle_authorizations?select=" + AUTHORIZATION_SELECT + "&vehicle_id=eq." + encodeURIComponent(vehicle.id),
          { headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey }, cache: "no-store" },
        );
        if (!existingResponse.ok) return fail("Could not check the existing official authorization.", 502);
        const existingRows = await existingResponse.json() as StoredAuthorization[];
        const existing = existingRows[0];
        if (existing && (existing.owner_id !== vehicle.driver_id || existing.vehicle_id !== vehicle.id || existing.service_type !== vehicle.service_type)) {
          return fail("Existing official authorization does not match this driver, vehicle or service.", 409);
        }
        if (existing?.review_status === "approved") {
          if (!sameOfficialAuthorization(existing, official.record)) return fail("An approved permit already exists. Review the discrepancy before replacing it.", 409);
          authorizationId = existing.id; // safe retry if the final vehicle update previously failed
        } else {
          const authorizationResponse = await fetch(
            cfg.supabaseUrl + "/rest/v1/vehicle_authorizations" +
              (existing ? "?id=eq." + encodeURIComponent(existing.id) + "&review_status=eq." + encodeURIComponent(existing.review_status) + "&updated_at=eq." + encodeURIComponent(existing.updated_at) : ""),
            {
              method: existing ? "PATCH" : "POST",
              headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json", Prefer: "return=representation" },
              body: JSON.stringify({ ...official.record, review_status: "approved", reviewed_by: user.id, reviewed_at: new Date().toISOString(), review_notes: notes || null, updated_at: new Date().toISOString() }),
              cache: "no-store",
            },
          );
          if (!authorizationResponse.ok) return fail("Could not save official authorization; the vehicle remains pending.", 409);
          const savedRows = await authorizationResponse.json() as StoredAuthorization[];
          if (!savedRows[0]?.id || savedRows[0].review_status !== "approved" || !sameOfficialAuthorization(savedRows[0], official.record)) {
            return fail("Official authorization was not saved; the vehicle remains pending.", 409);
          }
          authorizationId = savedRows[0].id;
        }
      }

      if (decision === "approved") {
        // Cars registered without a category or capacity could never match a ride request.
        // Give them the standard taxi profile (4 seats, 2 suitcases); the driver can change it later.
        await fetch(
          cfg.supabaseUrl + "/rest/v1/vehicles?id=eq." + encodeURIComponent(vehicle.id) + "&vehicle_category=is.null",
          {
            method: "PATCH",
            headers: { apikey: cfg.serviceKey, Authorization: "Bearer " + cfg.serviceKey, "Content-Type": "application/json" },
            body: JSON.stringify({ vehicle_category: "standard", passenger_capacity: 4, suitcase_capacity: 2, hand_luggage_capacity: 2, extra_luggage_capacity: 0 }),
            cache: "no-store",
          },
        ).catch(() => null);
      }

      const update = await fetch(
        cfg.supabaseUrl + "/rest/v1/vehicles?id=eq." + encodeURIComponent(vehicle.id) + (decision === "approved" ? "&verification_status=eq.pending&driver_id=eq." + encodeURIComponent(vehicle.driver_id) + "&service_type=eq." + encodeURIComponent(vehicle.service_type) : ""),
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
            is_online: false,
            is_available: false,
            verified_by: user.id,
            verified_at: new Date().toISOString(),
            verification_notes: notes || null,
            verification_checklist: decision === "approved"
              ? { required_document_types: requiredDocumentTypes, local_compliance_verified: true, official_authorization_verified: true, official_authorization_id: authorizationId, licence_holder_name: verifiedPermit?.holderName, licence_holder_is_other: verifiedPermit?.holderIsOther }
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
