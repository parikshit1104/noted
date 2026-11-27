import { createHash } from "node:crypto";
import { after } from "next/server";
import { dispatchNotifications } from "@/modules/slack/dispatch";
import { readSlackBody } from "@/lib/slack/body.mjs";
import { verifySlackRequest } from "@/lib/slack/verify.mjs";
import { createServiceClient } from "@/lib/supabase/service";
import { parseCommandPayload } from "@/modules/slack/command-payload.mjs";
import { runTaskCommand } from "@/modules/slack/task-operations";

export const runtime = "nodejs";
const ephemeral = (text: string) => Response.json({ response_type: "ephemeral", text }, { headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret) return new Response("Service unavailable", { status: 503 });
  const body = await readSlackBody(request);
  if (body === null) return new Response("Payload too large", { status: 413 });
  if (!verifySlackRequest({ body, timestamp: request.headers.get("x-slack-request-timestamp"), signature: request.headers.get("x-slack-signature"), secret })) return new Response("Unauthorized", { status: 401 });
  // This endpoint stays disabled until the test installation is explicitly configured.
  if (process.env.SLACK_COMMANDS_ENABLED !== "true") return new Response("Noted is not enabled yet.", { status: 503 });
  const team = process.env.SLACK_WORKSPACE_ID, app = process.env.SLACK_APP_ID;
  if (!team || !app) return new Response("Service unavailable", { status: 503 });
  const parsed = parseCommandPayload(body);
  if (!parsed.ok) {
    console.warn("Slack command rejected:", parsed.error);
    return ephemeral(parsed.error === "invalid_mention" ? "Select the person from Slack’s mention suggestions, or use their Slack member ID (for example U123ABC). They must also be an active member in Noted. Use /task people to see approved members." : "Command not recognized. Use /task help to see available commands.");
  }
  if (parsed.teamId !== team || parsed.appId !== app) return ephemeral("This workspace is not authorized.");
  try {
    const service = createServiceClient();
    const signal = AbortSignal.timeout(2200);
    const key = createHash("sha256").update(JSON.stringify([team, parsed.triggerId])).digest("hex");
    if (parsed.command.type !== "assign") {
      const outcome = await runTaskCommand(service, { team, actorSlackId: parsed.userId, command: parsed.command, key, signal });
      if (outcome.dispatch && process.env.SLACK_DISPATCH_ENABLED === "true") after(async () => { await dispatchNotifications(); });
      return ephemeral(outcome.text);
    }
    const lookup = await service.rpc("resolve_slack_assignment", { p_team_id: team, p_actor_slack_id: parsed.userId, p_assignee_slack_id: parsed.command.assigneeSlackId }).abortSignal(signal);
    if (lookup.error) return new Response("Service unavailable", { status: 503 });
    if (!Array.isArray(lookup.data) || lookup.data.length !== 1) return ephemeral("The assignee or your workspace access could not be verified. The assignee must be an active member in Noted; use /task people to see approved members.");
    const row = lookup.data[0];
    if (![row.workspace_id, row.actor_id, row.assignee_id, row.project_id].every(value => typeof value === "string")) return new Response("Service unavailable", { status: 503 });
    // The Slack trigger identifies this invocation for exact payload redelivery.
    // Slack does not document a universal logical-operation ID for slash retries.
    const hash = createHash("sha256").update(JSON.stringify([row.workspace_id, row.project_id, row.actor_id, row.assignee_id, parsed.command.title, "normal", "slack"])).digest("hex");
    const result = await service.rpc("create_task_transaction", { p_workspace_id: row.workspace_id, p_project_id: row.project_id, p_actor_id: row.actor_id, p_assignee_id: row.assignee_id, p_title: parsed.command.title, p_priority: "normal", p_source: "slack", p_operation_key: key, p_payload_hash: hash }).abortSignal(signal);
    if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || typeof result.data[0]?.task_id !== "string") return new Response("Service unavailable", { status: 503 });
    if (process.env.SLACK_DISPATCH_ENABLED === "true") after(async () => { await dispatchNotifications(); });
    return ephemeral("Task saved in Noted.");
  } catch {
    // The database may have committed before a timeout. A redelivery with the
    // same invocation key is safe; never claim a mutation failed or succeeded here.
    return new Response("Service unavailable", { status: 503 });
  }
}
