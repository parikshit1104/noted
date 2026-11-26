import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { sendAssignmentNotification } from "@/modules/slack/notification.mjs";

type Notification = { outbox_id: string; workspace_id: string; task_id: string; task_title: string; task_version: number; slack_user_id: string };
export async function dispatchNotifications() {
  if (process.env.SLACK_DISPATCH_ENABLED !== "true") return new Response("Service unavailable", { status: 503 });
  const token = process.env.SLACK_BOT_TOKEN, team = process.env.SLACK_WORKSPACE_ID;
  if (!token || !team || !/^T[A-Z0-9]+$/.test(team)) return new Response("Service unavailable", { status: 503 });
  try {
    const service = createServiceClient(), lease = randomUUID();
    const { data, error } = await service.rpc("claim_task_notifications", { p_team_id: team, p_lease_token: lease, p_limit: 1 });
    if (error || !Array.isArray(data)) return new Response("Service unavailable", { status: 503 });
    let delivered = 0, failed = 0;
    for (const item of data as Notification[]) {
      const outcome = await sendAssignmentNotification({ token, item });
      const success = outcome.ok;
      const retry = outcome.ok ? 60 : outcome.retry;
      const code = outcome.ok ? null : outcome.error;
      const result = await service.rpc("finish_task_notification", { p_workspace_id: item.workspace_id, p_outbox_id: item.outbox_id, p_lease_token: lease, p_delivered: success, p_retry_seconds: retry, p_error_code: code });
      if (result.error || result.data !== true) failed++;
      else if (success) delivered++;
      else failed++;
    }
    return Response.json({ delivered, failed }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response("Service unavailable", { status: 503 });
  }
}
