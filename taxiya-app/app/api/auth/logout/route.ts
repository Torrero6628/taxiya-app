import { NextResponse } from "next/server";

const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge: 0 };

export async function POST() {
  const response = NextResponse.json({ signed_out: true });
  response.cookies.set("taxiya_access", "", options);
  response.cookies.set("taxiya_refresh", "", options);
  return response;
}
