import { createHash } from "node:crypto";
import { validateNewTask } from "./rules.mjs";

// Server-only adapter proposal. Do not wire to a route until the SQL proposal,
// verified identity mapping, database privileges and real concurrency tests pass.
// `client` must be a trusted server client and must never reach a browser.
export async function createTaskRpc(client, input) {
  const { actorId, workspaceId, projectId, assigneeId = null, title, priority, source, idempotencyKey } = input ?? {};
  const required = [actorId, workspaceId, projectId, idempotencyKey];
  if (!required.every((s) => typeof s === "string" && s.length > 0 && s.length <= 200) ||
      (assigneeId !== null && (typeof assigneeId !== "string" || !assigneeId || assigneeId.length > 200)) ||
      !["slack", "web"].includes(source)) return { ok: false, error: "invalid_request" };
  const validation = validateNewTask({ title, priority });
  if (!validation.ok) return { ok: false, error: "invalid_task" };
  const payloadHash = createHash("sha256").update(JSON.stringify([workspaceId, projectId, actorId, assigneeId, validation.value.title, validation.value.priority, source])).digest("hex");
  let result;
  try {
    result = await client.rpc("create_task_transaction", {
    p_workspace_id: workspaceId, p_project_id: projectId, p_actor_id: actorId,
    p_assignee_id: assigneeId, p_title: validation.value.title, p_priority: validation.value.priority,
    p_source: source, p_operation_key: idempotencyKey, p_payload_hash: payloadHash,
    });
  } catch {
    return { ok: false, error: "unavailable" };
  }
  const { data, error } = result;
  if (error) {
    if (error.code === "42501") return { ok: false, error: "forbidden" };
    if (error.code === "P0409") return { ok: false, error: "idempotency_conflict" };
    return { ok: false, error: "unavailable" };
  }
  if (!Array.isArray(data) || data.length !== 1 || typeof data[0]?.task_id !== "string" || typeof data[0]?.replayed !== "boolean") return { ok: false, error: "unavailable" };
  return { ok: true, taskId: data[0].task_id, replayed: data[0].replayed };
}
