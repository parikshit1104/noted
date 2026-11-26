import { test } from "node:test";
import assert from "node:assert/strict";
import { sendAssignmentNotification } from "../src/modules/slack/notification.mjs";
const item = { workspace_id: "workspace", task_id: "task", task_title: "Check <@U123> & report", task_version: 1, slack_user_id: "U123" };
test("opens a direct message and sends a plain-text task card", async () => {
  const calls = [];
  const request = async (url, options) => { calls.push({ url, payload: JSON.parse(options.body) }); return Response.json(calls.length === 1 ? { ok: true, channel: { id: "D123" } } : { ok: true }); };
  assert.deepEqual(await sendAssignmentNotification({ token: "test", item, request }), { ok: true });
  assert.equal(calls[0].payload.users, "U123");
  assert.equal(calls[1].payload.channel, "D123");
  assert.equal(calls[1].payload.text.includes("<@U123>"), false);
  assert.equal(calls[1].payload.blocks[0].text.type, "plain_text");
  assert.equal(calls[1].payload.blocks[1].elements[0].action_id, "complete_task");
});
test("honors Slack rate limits and reports network failures without secrets", async () => {
  const rate = await sendAssignmentNotification({ token: "test", item, request: async () => new Response("", { status: 429, headers: { "retry-after": "120" } }) });
  assert.deepEqual(rate, { ok: false, retry: 120, error: "rate_limited" });
  const error = await sendAssignmentNotification({ token: "test", item, request: async () => { throw Error("secret"); } });
  assert.deepEqual(error, { ok: false, retry: 60, error: "network_error" });
});
