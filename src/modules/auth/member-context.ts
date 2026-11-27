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
    const lookup = () => service.from("workspace_members")
      .select("id, workspace_id, slack_user_id, role, workspaces!inner(slack_team_id)")
      .eq("auth_user_id", user.id).eq("active", true).eq("workspaces.slack_team_id", teamId).maybeSingle();
    let { data: member, error: memberError } = await lookup();
    if (memberError) return { kind: "unavailable" } as const;
    // This optional path links only an existing approved member. It is disabled
    // until the reviewed approval migration is explicitly authorized and applied.
    if (!member && process.env.MEMBER_PROVISIONING_ENABLED === "true") {
      const linked = await service.rpc("link_approved_slack_identity", { p_auth_user_id: user.id, p_slack_team_id: teamId, p_slack_user_id: identity.provider_id });
      if (linked.error) return { kind: "unavailable" } as const;
      if (linked.data === true) ({ data: member, error: memberError } = await lookup());
      if (memberError) return { kind: "unavailable" } as const;
    }
    if (!member || member.slack_user_id !== identity.provider_id || !["admin", "member"].includes(member.role)) return { kind: "forbidden" } as const;
    return { kind: "ok", userId: user.id, memberId: member.id as string, workspaceId: member.workspace_id as string, slackUserId: member.slack_user_id as string, role: member.role as "admin" | "member", teamId, service } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}
