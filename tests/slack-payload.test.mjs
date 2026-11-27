import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCommandPayload } from "../src/modules/slack/command-payload.mjs";
const fields = { team_id: "T123", user_id: "U123", api_app_id: "A123", command: "/task", text: 'assign <@U456> "Fix login"', trigger_id: "123.456.abc" };
test("parses Slack form payload without retaining response URLs or deprecated tokens", () => {
  const data = new URLSearchParams({ ...fields, token: "not-a-secret", response_url: "https://example.invalid/secret" });
  const parsed = parseCommandPayload(data.toString());
  assert.equal(parsed.ok, true);
  assert.deepEqual(Object.keys(parsed).sort(), ["appId", "command", "ok", "teamId", "triggerId", "userId"]);
  assert.equal(parsed.command.assigneeSlackId, "U456");
});
test("rejects duplicate, missing and malformed identity and command fields", () => {
  const duplicate = new URLSearchParams(fields); duplicate.append("team_id", "T456");
  assert.equal(parseCommandPayload(duplicate.toString()).ok, false);
  for (const change of [{ team_id: "bad" }, { user_id: "bot" }, { api_app_id: "" }, { command: "/other" }, { trigger_id: "" }, { text: "done TSK-1" }]) {
    assert.equal(parseCommandPayload(new URLSearchParams({ ...fields, ...change }).toString()).ok, false);
  }
});

test("assign me resolves only to the signed request's actor", () => {
  const data = new URLSearchParams({ ...fields, text: "assign me Try Slack" });
  const parsed = parseCommandPayload(data.toString());
  assert.equal(parsed.ok, true);
  assert.equal(parsed.command.assigneeSlackId, fields.user_id);
});

test("identifies plain typed usernames so the handler can explain how to mention a member", () => {
  const data = new URLSearchParams({ ...fields, text: "assign @otheruser Review" });
  assert.equal(parseCommandPayload(data.toString()).error, "invalid_mention");
});
