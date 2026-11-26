import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCompletionPayload } from "../src/modules/slack/interaction-payload.mjs";
const payload = { type: "block_actions", team: { id: "T123" }, user: { id: "U123" }, api_app_id: "A123", actions: [{ action_id: "complete_task", action_ts: "1234.5678", value: JSON.stringify({ workspace: "10000000-0000-4000-8000-000000000001", task: "50000000-0000-4000-8000-000000000001", version: 1 }) }] };
const body = (x) => new URLSearchParams({ payload: JSON.stringify(x) }).toString();
test("extracts only the signed completion fields", () => { const result = parseCompletionPayload(body(payload)); assert.equal(result.taskId, "50000000-0000-4000-8000-000000000001"); assert.equal(result.version, 1); });
test("rejects malformed, ambiguous or unrelated actions", () => {
  for (const value of ["", "payload=x", `${body(payload)}&payload=x`, body({ ...payload, type: "view_submission" }), body({ ...payload, actions: [] }), body({ ...payload, team: { id: "E123" } }), body({ ...payload, actions: [{ ...payload.actions[0], action_ts: "invalid" }] })]) assert.equal(parseCompletionPayload(value), null);
});
