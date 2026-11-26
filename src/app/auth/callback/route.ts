import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { parseAppOrigin } from "@/lib/security/app-origin.mjs";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.getAll("code");
  // Redirect only to the configured app origin, never an untrusted Host header.
  let appOrigin: URL;
  try {
    appOrigin = parseAppOrigin(publicEnv().NEXT_PUBLIC_APP_URL);
  } catch {
    return new Response("Sign-in unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  let status = "unavailable";
  if (code.length === 1 && code[0] && code[0].length <= 2048) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code[0]);
      if (!error) status = "awaiting_access";
    } catch {
      // Avoid exposing OAuth details, tokens or internal errors.
    }
  }
  const target = new URL(status === "awaiting_access" ? "/my-tasks" : "/login", appOrigin);
  if (status !== "awaiting_access") target.searchParams.set("status", status);
  const response = NextResponse.redirect(target);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
