import { NextResponse } from "next/server";

function cookie(request: Request, name: string) {
  const part = (request.headers.get("cookie") || "").split(";").map((v) => v.trim()).find((v) => v.startsWith(name + "="));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : "";
}

export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const access = cookie(request, "taxiya_access");
  if (!base || !anon) return NextResponse.json({ authenticated: false }, { status: 503 });
  if (!access) return NextResponse.json({ authenticated: false }, { status: 401 });
  const response = await fetch(base + "/auth/v1/user", {
    headers: { apikey: anon, Authorization: "Bearer " + access }, cache: "no-store",
  });
  if (!response.ok) return NextResponse.json({ authenticated: false }, { status: 401 });
  const user = await response.json() as { id?: string; email?: string };
  if (!user.id) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, user_id: user.id, email: user.email || "" }, {
    headers: { "Cache-Control": "no-store, private" },
  });
}
