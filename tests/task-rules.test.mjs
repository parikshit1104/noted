import { test } from "node:test";
import assert from "node:assert/strict";
import { validateCompletion, validateNewTask } from "../src/modules/tasks/rules.mjs";

test("validates task titles and defaults priority without requiring a project or deadline", () => {
  assert.deepEqual(validateNewTask({ title: "  Fix login  " }), { ok: true, value: { title: "Fix login", priority: "normal" } });
  for (const title of ["", " ", "a\nb", "x".repeat(201)]) assert.equal(validateNewTask({ title }).ok, false);
  assert.equal(validateNewTask({ title: "a", priority: "invalid" }).ok, false);
  assert.equal(validateNewTask({ title: "😀".repeat(200) }).ok, true);
});
test("completion is idempotent and rejects blocked, archived and review-required tasks", () => {
  const task = { status: "todo", archived: false, reviewRequired: false };
  assert.deepEqual(validateCompletion(task), { ok: true, status: "completed", changed: true });
  assert.deepEqual(validateCompletion({ ...task, status: "completed" }), { ok: true, status: "completed", changed: false });
  for (const changes of [{ status: "blocked" }, { archived: true }, { reviewRequired: true }, { status: "unknown" }, { reviewRequired: undefined }]) assert.equal(validateCompletion({ ...task, ...changes }).ok, false);
});
