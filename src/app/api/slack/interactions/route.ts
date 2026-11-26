import { createHash } from "node:crypto";
import { readSlackBody } from "@/lib/slack/body.mjs";
import { verifySlackRequest } from "@/lib/slack/verify.mjs";
import { createServiceClient } from "@/lib/supabase/service";
import { parseCompletionPayload } from "@/modules/slack/interaction-payload.mjs";

export const runtime = "nodejs";
const ephemeral = (text: string) => Response.json({ response_type: "ephemeral", text }, { headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret) return new Response("Service unavailable", { status: 503 });
  const body = await readSlackBody(request);
  if (body === null) return new Response("Payload too large", { status: 413 });
  if (!verifySlackRequest({ body, timestamp: request.headers.get("x-slack-request-timestamp"), signature: request.headers.get("x-slack-signature"), secret })) return new Response("Unauthorized", { status: 401 });
  if (process.env.SLACK_INTERACTIONS_ENABLED !== "true") return new Response("Noted is not enabled yet.", { status: 503 });
  const team = process.env.SLACK_WORKSPACE_ID, app = process.env.SLACK_APP_ID;
  if (!team || !app) return new Response("Service unavailable", { status: 503 });
  const p = parseCompletionPayload(body);
  if (!p || p.teamId !== team || p.appId !== app) return ephemeral("This action could not be verified.");
  try {
    const service = createServiceClient(), signal = AbortSignal.timeout(2200);
    const lookup = await service.rpc("resolve_slack_assignment", { p_team_id: team, p_actor_slack_id: p.userId, p_assignee_slack_id: p.userId }).abortSignal(signal);
    if (lookup.error) return new Response("Service unavailable", { status: 503 });
    if (!Array.isArray(lookup.data) || lookup.data.length !== 1 || lookup.data[0].workspace_id !== p.workspaceId) return ephemeral("Your workspace access could not be verified.");
    const actor = lookup.data[0].actor_id;
    if (typeof actor !== "string") return new Response("Service unavailable", { status: 503 });
    const key = createHash("sha256").update(JSON.stringify([team, p.userId, p.actionTs, p.taskId])).digest("hex");
    const hash = createHash("sha256").update(JSON.stringify(["complete", p.workspaceId, actor, p.taskId, p.version, "slack"])).digest("hex");
    const result = await service.rpc("complete_task_transaction", { p_workspace_id: p.workspaceId, p_actor_id: actor, p_task_id: p.taskId, p_expected_version: p.version, p_source: "slack", p_operation_key: key, p_payload_hash: hash }).abortSignal(signal);
    if (result.error?.code === "P0410") return ephemeral("This task has changed. Open Noted to see its current status.");
    if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || result.data[0]?.task_id !== p.taskId) return new Response("Service unavailable", { status: 503 });
    return ephemeral("Task marked complete in Noted.");
  } catch { return new Response("Service unavailable", { status: 503 }); }
}
