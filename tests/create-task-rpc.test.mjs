import { test } from "node:test";
import assert from "node:assert/strict";
import { createTaskRpc } from "../src/modules/tasks/create-task-rpc.mjs";

const input = { actorId: "actor", workspaceId: "workspace", projectId: "project", title: "  Fix login ", source: "web", idempotencyKey: "operation" };
test("sends one normalized operation to one database RPC", async () => {
  let calls = 0;
  const client = { rpc: async (name, args) => { calls++; assert.equal(name, "create_task_transaction"); assert.equal(args.p_title, "Fix login"); assert.equal(args.p_priority, "normal"); assert.equal(args.p_assignee_id, null); assert.match(args.p_payload_hash, /^[0-9a-f]{64}$/); return { data: [{ task_id: "task", replayed: false }], error: null }; } };
  assert.deepEqual(await createTaskRpc(client, input), { ok: true, taskId: "task", replayed: false });
  assert.equal(calls, 1);
});
test("rejects invalid input and maps database errors without leaking details", async () => {
  assert.equal((await createTaskRpc({ rpc: () => { throw Error("unexpected"); } }, { ...input, title: "" })).error, "invalid_task");
  for (const [code, expected] of [["42501", "forbidden"], ["P0409", "idempotency_conflict"], ["other", "unavailable"]]) {
    const client = { rpc: async () => ({ data: null, error: { code, message: "private details" } }) };
    assert.deepEqual(await createTaskRpc(client, input), { ok: false, error: expected });
  }
  assert.equal((await createTaskRpc({ rpc: async () => ({ data: [], error: null }) }, input)).error, "unavailable");
  assert.equal((await createTaskRpc({ rpc: async () => { throw Error("network"); } }, input)).error, "unavailable");
});
