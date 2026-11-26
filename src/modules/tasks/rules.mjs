/** Pure task rules. Callers must authenticate and authorize before using these. */
export function validateNewTask(input) {
  if (!input || typeof input.title !== "string") return { ok: false, error: "Title is required." };
  const title = input.title.trim();
  if (!title || [...title].length > 200 || /[\r\n\x00-\x1f\x7f]/.test(title)) {
    return { ok: false, error: "Title must be 1–200 characters on one line." };
  }
  const priority = input.priority ?? "normal";
  if (!["urgent", "high", "normal", "low"].includes(priority)) return { ok: false, error: "Invalid priority." };
  return { ok: true, value: { title, priority } };
}

/** No persistence or authorization occurs here. Review requirements fail closed. */
export function validateCompletion(task) {
  if (!task || !["todo", "in_progress", "blocked", "in_review", "completed"].includes(task.status) || typeof task.reviewRequired !== "boolean") {
    return { ok: false, error: "Invalid task state." };
  }
  if (task.archived !== false) return { ok: false, error: "Archived tasks cannot be changed." };
  if (task.status === "completed") return { ok: true, status: "completed", changed: false };
  if (task.status === "blocked") return { ok: false, error: "Resolve the blocker before completing the task." };
  if (task.reviewRequired) return { ok: false, error: "Review is required before completion." };
  return { ok: true, status: "completed", changed: true };
}
