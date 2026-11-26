import { createHash } from "node:crypto";
import { validateNewTask } from "./rules.mjs";

/**
 * Shared Phase 0 application logic. The caller must derive actorId from a verified
 * session or verified Slack identity, never request data. The adapter must provide
 * one durable SERIALIZABLE transaction: authorization, claim, task, audit and
 * outbox writes all commit or all roll back. No production adapter exists yet.
 */
export async function createTask({ transaction, actorId, workspaceId, projectId, assigneeId = null, title, priority, source, idempotencyKey }) {
  if (![actorId, workspaceId, projectId, idempotencyKey].every((s) => typeof s === "string" && s.length > 0 && s.length <= 200) ||
      (assigneeId !== null && (typeof assigneeId !== "string" || !assigneeId || assigneeId.length > 200)) ||
      !["slack", "web"].includes(source)) {
    return { ok: false, error: "invalid_request" };
  }
  const validation = validateNewTask({ title, priority });
  if (!validation.ok) return { ok: false, error: "invalid_task" };
  const task = { ...validation.value, workspaceId, projectId, creatorId: actorId, assigneeId };
  const payloadHash = createHash("sha256").update(JSON.stringify([task.workspaceId, task.projectId, task.creatorId, task.assigneeId, task.title, task.priority, source])).digest("hex");
  return transaction(async (tx) => {
    // Check current authorization even on replay, so offboarded users gain no access.
    if (!(await tx.canCreateTask({ workspaceId, projectId, actorId, assigneeId }))) return { ok: false, error: "forbidden" };
    // claimOperation must atomically serialize concurrent attempts on this scoped key.
    const scope = { workspaceId, actorId, source, key: idempotencyKey, payloadHash };
    const claim = await tx.claimOperation(scope);
    if (claim.kind === "conflict") return { ok: false, error: "idempotency_conflict" };
    if (claim.kind === "replay") return { ok: true, taskId: claim.taskId, replayed: true };
    if (claim.kind !== "new") throw new Error("Invalid operation claim result");
    const taskId = await tx.insertTask(task);
    await tx.insertActivity({ workspaceId, taskId, actorId, source, action: "created", changes: task });
    if (assigneeId) await tx.enqueueAssignment({ workspaceId, taskId, assigneeId });
    await tx.finishOperation({ ...scope, taskId });
    return { ok: true, taskId, replayed: false };
  });
}
