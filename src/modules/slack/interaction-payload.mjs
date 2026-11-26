const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Only call after verifying Slack's signature; actor and workspace still need authorization.
export function parseCompletionPayload(body) {
  if (typeof body !== "string" || body.length > 256 * 1024) return null;
  const form = new URLSearchParams(body);
  if (form.getAll("payload").length !== 1) return null;
  try {
    const p = JSON.parse(form.get("payload"));
    if (p.type !== "block_actions" || !/^T[A-Z0-9]+$/.test(p.team?.id ?? "") || !/^[UW][A-Z0-9]+$/.test(p.user?.id ?? "") || !/^A[A-Z0-9]+$/.test(p.api_app_id ?? "") || !Array.isArray(p.actions) || p.actions.length !== 1) return null;
    const action = p.actions[0];
    if (action.action_id !== "complete_task" || typeof action.action_ts !== "string" || !/^\d{1,20}\.\d{1,12}$/.test(action.action_ts) || typeof action.value !== "string" || action.value.length > 500) return null;
    const value = JSON.parse(action.value);
    if (!uuid.test(value.workspace ?? "") || !uuid.test(value.task ?? "") || !Number.isSafeInteger(value.version) || value.version < 1) return null;
    return { teamId: p.team.id, userId: p.user.id, appId: p.api_app_id, actionTs: action.action_ts, workspaceId: value.workspace, taskId: value.task, version: value.version };
  } catch { return null; }
}
