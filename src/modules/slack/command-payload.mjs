import { parseTaskCommand } from "./task-command.mjs";

// Call only after verifying Slack's signature on the original request body.
// IDs are untrusted inputs until the installation and active membership are checked.
export function parseCommandPayload(body) {
  if (typeof body !== "string" || body.length > 256 * 1024) return { ok: false, error: "invalid_payload" };
  const fields = new URLSearchParams(body);
  for (const name of ["team_id", "user_id", "api_app_id", "command", "text", "trigger_id"]) {
    if (fields.getAll(name).length !== 1) return { ok: false, error: "invalid_payload" };
  }
  const teamId = fields.get("team_id");
  const userId = fields.get("user_id");
  const appId = fields.get("api_app_id");
  const triggerId = fields.get("trigger_id");
  if (!/^T[A-Z0-9]+$/.test(teamId) || !/^[UW][A-Z0-9]+$/.test(userId) || !/^A[A-Z0-9]+$/.test(appId) || !triggerId || triggerId.length > 255 || fields.get("command") !== "/task") return { ok: false, error: "invalid_payload" };
  const command = parseTaskCommand(fields.get("text"), userId);
  if (!command) {
    const text = fields.get("text");
    if (/^(?:assign\s+@|reassign\s+\S+\s+@|create\s+\S+\s+@)/i.test(text.trim())) return { ok: false, error: "invalid_mention" };
    return { ok: false, error: "invalid_command" };
  }
  return { ok: true, teamId, userId, appId, triggerId, command };
}
