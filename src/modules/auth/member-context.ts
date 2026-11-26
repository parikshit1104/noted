import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/** Resolve a verified session to an active member of the configured Slack workspace. */
export async function memberContext() {
  try {
    const teamId = process.env.SLACK_WORKSPACE_ID;
    if (!teamId || !/^T[A-Z0-9]+$/.test(teamId)) return { kind: "unavailable" } as const;
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user || user.is_anonymous) return { kind: "unauthenticated" } as const;
    // Deny mixed or missing identities until session-specific provider verification exists.
    if (user.identities?.length !== 1 || user.identities[0].provider !== "slack_oidc") return { kind: "forbidden" } as const;
    const identity = user.identities[0].identity_data;
    const claims = identity?.custom_claims;
    if (!claims || typeof claims !== "object" || claims["https://slack.com/team_id"] !== teamId || typeof identity?.provider_id !== "string") return { kind: "forbidden" } as const;
    const service = createServiceClient();
    const { data: member, error: memberError } = await service.from("workspace_members")
      .select("id, workspace_id, slack_user_id, workspaces!inner(slack_team_id)")
      .eq("auth_user_id", user.id).eq("active", true).eq("workspaces.slack_team_id", teamId).maybeSingle();
    if (memberError) return { kind: "unavailable" } as const;
    if (!member || member.slack_user_id !== identity.provider_id) return { kind: "forbidden" } as const;
    return { kind: "ok", userId: user.id, memberId: member.id as string, workspaceId: member.workspace_id as string, teamId, service } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
