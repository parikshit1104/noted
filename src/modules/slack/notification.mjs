async function slackCall(request, method, token, payload) {
  const response = await request(`https://slack.com/api/${method}`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(7000), cache: "no-store" });
  if (response.status === 429) {
    const seconds = Number(response.headers.get("retry-after"));
    return { ok: false, retry: Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 86400) : 60, error: "rate_limited" };
  }
  if (!response.ok) return { ok: false, retry: 60, error: "http_error" };
  const json = await response.json();
  if (!json || typeof json !== "object" || json.ok !== true) return { ok: false, retry: 60, error: "slack_error" };
  return { ok: true, data: json };
}
export async function sendAssignmentNotification({ token, item, request = fetch }) {
  try {
    const conversation = await slackCall(request, "conversations.open", token, { users: item.slack_user_id });
    if (!conversation.ok) return conversation;
    const channel = conversation.data.channel?.id;
    if (typeof channel !== "string" || !/^D[A-Z0-9]+$/.test(channel)) return { ok: false, retry: 60, error: "slack_error" };
    const safeTitle = item.task_title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const result = await slackCall(request, "chat.postMessage", token, {
      channel, text: `Task assigned: ${safeTitle}`, parse: "none", unfurl_links: false, unfurl_media: false,
      blocks: [
        { type: "section", text: { type: "plain_text", text: `Task assigned: ${item.task_title}`, emoji: false } },
        { type: "actions", elements: [{ type: "button", action_id: "complete_task", text: { type: "plain_text", text: "Complete" }, value: JSON.stringify({ workspace: item.workspace_id, task: item.task_id, version: item.task_version }) }] },
      ],
    });
    return result.ok ? { ok: true } : result;
  } catch { return { ok: false, retry: 60, error: "network_error" }; }
}
