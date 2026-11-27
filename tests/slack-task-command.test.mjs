import { test } from "node:test";
import assert from "node:assert/strict";
import { parseTaskCommand } from "../src/modules/slack/task-command.mjs";
const id = "22222222-2222-4222-8222-222222222222";
test("parses supported reads and task changes", () => {
  for (const name of ["help", "mine", "team", "people", "projects", "completed", "overdue"]) assert.equal(parseTaskCommand(name, "U123").type, name);
  for (const name of ["view", "comments", "activity", "blockers", "start", "done", "reopen"]) assert.deepEqual(parseTaskCommand(`${name} ${id}`, "U123"), { type: name, taskId: id });
  for (const name of ["block", "unblock", "edit", "description", "comment"]) assert.deepEqual(parseTaskCommand(`${name} ${id} hello there`, "U123"), { type: name, taskId: id, value: "hello there" });
  assert.deepEqual(parseTaskCommand(`reassign ${id} me`, "U123"), { type: "reassign", taskId: id, value: "U123" });
  assert.deepEqual(parseTaskCommand(`reassign ${id} <@U456>`, "U123"), { type: "reassign", taskId: id, value: "U456" });
  assert.deepEqual(parseTaskCommand(`reassign ${id} none`, "U123"), { type: "reassign", taskId: id, value: "" });
  assert.equal(parseTaskCommand(`due ${id} 2026-02-30`, "U123"), null);
  assert.equal(parseTaskCommand(`due ${id} 2026-02-28`, "U123").value, "2026-02-28");
});
test("rejects ambiguous or unsafe inputs", () => {
  for (const input of [`done ${id} extra`, "view invalid", `comment ${id}`, `priority ${id} highest`, `reassign ${id} @someone`, `block ${id} a\nb`, `edit ${id} ${"a".repeat(201)}`]) assert.equal(parseTaskCommand(input, "U123"), null, input);
});

test('parses creation in a selected project and validates its arguments', () => {
  const project = '22222222-2222-4222-8222-222222222222';
  assert.deepEqual(parseTaskCommand(`create ${project} me high Prepare review`, 'U123'), { type: 'create', projectId: project, assigneeSlackId: 'U123', priority: 'high', title: 'Prepare review' });
  assert.equal(parseTaskCommand(`create ${project} anyone high Prepare review`, 'U123'), null);
});

test("accepts member IDs for creation and reassignment", () => {
  assert.equal(parseTaskCommand(`create ${id} U123 high Review`, "U456").assigneeSlackId, "U123");
  assert.equal(parseTaskCommand(`reassign ${id} @U123`, "U456").value, "U123");
  assert.equal(parseTaskCommand(`reassign ${id} @user`, "U456"), null);
});

test("offers short everyday commands and short task IDs", () => {
  assert.deepEqual(parseTaskCommand("add Prepare release", "U123"), { type: "assign", assigneeSlackId: "U123", title: "Prepare release" });
  assert.equal(parseTaskCommand("list", "U123").type, "mine");
  assert.deepEqual(parseTaskCommand("complete 22222222", "U123"), { type: "done", taskId: "22222222" });
  assert.deepEqual(parseTaskCommand("note 22222222 Working on it", "U123"), { type: "comment", taskId: "22222222", value: "Working on it" });
});
