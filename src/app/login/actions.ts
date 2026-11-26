"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { parseAppOrigin } from "@/lib/security/app-origin.mjs";

export async function startSlackSignIn() {
  let authorizationUrl: string | null = null;
  try {
    const env = publicEnv();
    const appUrl = parseAppOrigin(env.NEXT_PUBLIC_APP_URL);
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "slack_oidc",
      options: { redirectTo: new URL("/auth/callback", appUrl).toString() },
    });
    if (error || !data.url) throw new Error("Sign-in unavailable");
    authorizationUrl = data.url;
  } catch {
    redirect("/login?status=unavailable");
  }
  redirect(authorizationUrl);
}
