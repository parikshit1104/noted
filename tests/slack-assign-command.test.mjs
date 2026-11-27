import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAssignCommand } from "../src/modules/slack/assign-command.mjs";

test("parses an explicit Slack mention and title", () => {
  assert.deepEqual(parseAssignCommand('assign <@U123ABC> "Fix login"'), { ok: true, command: { type: "assign", assigneeSlackId: "U123ABC", title: "Fix login" } });
  assert.equal(parseAssignCommand("assign <@W123|name> Fix login").command.title, "Fix login");
});
test("rejects ambiguous mentions, unsupported options, malformed titles and limits", () => {
  for (const command of ["assign @person title", "assign <@U123> ", 'assign <@U123> "unfinished', 'assign <@U123> "a" trailing', "assign <@U123> title --priority high", "assign <@U123> line\nother", `assign <@U123> ${"a".repeat(201)}`, "assign <@U123> \u0000title"]) {
    assert.equal(parseAssignCommand(command).ok, false, command);
  }
  assert.equal(parseAssignCommand(`assign <@U123> ${"a".repeat(200)}`).ok, true);
});
test("accepts a Slack member ID as a fallback without accepting arbitrary display names", () => {
  assert.equal(parseAssignCommand("assign U123ABC Review").command.assigneeSlackId, "U123ABC");
  assert.equal(parseAssignCommand("assign @U123ABC Review").command.assigneeSlackId, "U123ABC");
  assert.equal(parseAssignCommand("assign @user Review").ok, false);
});
