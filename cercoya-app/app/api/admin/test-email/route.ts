import { NextResponse } from "next/server";
import { notifyAdmins } from "../../../../lib/admin-notify";

// Admin: send a test e-mail to the administrators and report the mail server's answer.
type User = { id: string; email?: string; email_confirmed_at?: string | null; confirmed_at?: string | null };

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

async function adminConfig(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admins = (process.env.TAXIYA_ADMIN_EMAILS || "").split(",").map((email) => email.trim().toLowerCase()).filter(Boolean);
  if (!supabaseUrl || !anonKey || !serviceKey) return { error: "Admin service is not configured.", status: 503 };
  if (admins.length === 0) return { error: "Set TAXIYA_ADMIN_EMAILS in the server environment.", status: 503 };
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { error: "Authentication required.", status: 401 };
  const response = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: anonKey, Authorization: "Bearer " + token }, cache: "no-store" });
  if (!response.ok) return { error: "Invalid session.", status: 401 };
  const user = await response.json() as User;
  const email = user.email?.trim().toLowerCase();
  if (!user.id || !email || !(user.email_confirmed_at || user.confirmed_at) || !admins.includes(email)) {
    return { error: "Administrator access required.", status: 403 };
  }
  return { supabaseUrl, serviceKey, adminId: user.id };
}

export async function POST(request: Request) {
  const cfg = await adminConfig(request);
  if ("error" in cfg) return fail(cfg.error as string, cfg.status as number);
  const result = await notifyAdmins("TAXIYA · Correo de prueba", ["Si lees esto, los avisos de TAXIYA funcionan."], { href: new URL(request.url).origin + "/admin/stats", label: "Abrir estadísticas" });
  return NextResponse.json(result === true ? { sent: true } : { sent: false, error: result }, { headers: { "Cache-Control": "no-store" } });
}
