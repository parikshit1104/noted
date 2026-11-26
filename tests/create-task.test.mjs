import { test } from "node:test";
import assert from "node:assert/strict";
import { createTask } from "../src/modules/tasks/create-task.mjs";

// This fake tests orchestration and rollback only; it cannot prove database isolation.
function store() {
  let data = { operations: {}, tasks: [], activities: [], outbox: [], allow: true };
  const transaction = async (fn) => {
    const draft = structuredClone(data);
    const tx = {
      canCreateTask: async () => draft.allow,
      claimOperation: async ({ key, payloadHash }) => {
        const prior = draft.operations[key];
        return !prior ? { kind: "new" } : prior.hash === payloadHash ? { kind: "replay", taskId: prior.taskId } : { kind: "conflict" };
      },
      insertTask: async (task) => { draft.tasks.push(task); return `task-${draft.tasks.length}`; },
      insertActivity: async (activity) => { draft.activities.push(activity); },
      enqueueAssignment: async (event) => { if (draft.failOutbox) throw Error("outbox unavailable"); draft.outbox.push(event); },
      finishOperation: async ({ key, payloadHash, taskId }) => { draft.operations[key] = { hash: payloadHash, taskId }; },
    };
    const result = await fn(tx);
    data = draft;
    return result;
  };
  return { transaction, snapshot: () => data, deny: () => { data.allow = false; }, failOutbox: () => { data.failOutbox = true; } };
}
const request = { actorId: "member-1", workspaceId: "workspace-1", projectId: "project-1", assigneeId: "member-2", title: "Fix login", source: "slack", idempotencyKey: "request-1" };
test("creates task, activity, outbox and replay result through one transaction", async () => {
  const db = store();
  assert.deepEqual(await createTask({ ...request, transaction: db.transaction }), { ok: true, taskId: "task-1", replayed: false });
  assert.deepEqual(await createTask({ ...request, transaction: db.transaction }), { ok: true, taskId: "task-1", replayed: true });
  assert.equal(db.snapshot().tasks.length, 1);
  assert.equal(db.snapshot().activities.length, 1);
  assert.equal(db.snapshot().outbox.length, 1);
  assert.equal((await createTask({ ...request, title: "Different", transaction: db.transaction })).error, "idempotency_conflict");
  db.deny();
  assert.equal((await createTask({ ...request, transaction: db.transaction })).error, "forbidden");
});
test("a failed outbox insert rolls back task and audit in a transactional adapter", async () => {
  const db = store();
  db.failOutbox();
  await assert.rejects(createTask({ ...request, transaction: db.transaction }), /outbox unavailable/);
  assert.equal(db.snapshot().tasks.length, 0);
  assert.equal(db.snapshot().activities.length, 0);
  assert.deepEqual(db.snapshot().operations, {});
});
test("rejects invalid input and omits assignment notification for unassigned tasks", async () => {
  const db = store();
  assert.equal((await createTask({ ...request, title: "", transaction: db.transaction })).error, "invalid_task");
  assert.equal((await createTask({ ...request, source: "unknown", transaction: db.transaction })).error, "invalid_request");
  assert.equal((await createTask({ ...request, assigneeId: null, transaction: db.transaction })).ok, true);
  assert.equal(db.snapshot().outbox.length, 0);
});
