"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { dispatchNotifications } from "@/modules/slack/dispatch";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function addComment(form: FormData) {
  const taskId = form.get("taskId"), key = form.get("operationKey"), body = form.get("body");
  if (typeof taskId !== "string" || !uuid.test(taskId)) redirect("/my-tasks");
  const path = `/tasks/${taskId}`;
  if (typeof key !== "string" || !uuid.test(key) || typeof body !== "string" || !body.trim() || [...body.trim()].length > 10000 || body.includes("\0")) redirect(`${path}?status=invalid`);
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect(`${path}?status=unavailable`);
  const normalized = body.trim();
  const hash = createHash("sha256").update(JSON.stringify(["comment", ctx.workspaceId, ctx.memberId, taskId, normalized, "web"])).digest("hex");
  let result;
  try { result = await ctx.service.rpc("add_task_comment", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_body: normalized, p_source: "web", p_operation_key: key, p_payload_hash: hash }); }
  catch { redirect(`${path}?status=unavailable`); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || typeof result.data[0]?.comment_id !== "string") redirect(`${path}?status=unavailable`);
  revalidatePath(path);
  redirect(`${path}?status=commented`);
}

export async function updateContext(form: FormData) {
  const taskId = form.get("taskId"), key = form.get("operationKey"), rawVersion = form.get("version"), description = form.get("description"), rawDue = form.get("dueOn");
  if (typeof taskId !== "string" || !uuid.test(taskId)) redirect("/my-tasks");
  const path = `/tasks/${taskId}`;
  if (typeof key !== "string" || !uuid.test(key) || typeof rawVersion !== "string" || !/^[1-9]\d{0,14}$/.test(rawVersion) || typeof description !== "string" || [...description].length > 20000 || description.includes("\0") || typeof rawDue !== "string" || (rawDue !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(rawDue))) redirect(`${path}?status=context_invalid`);
  const version = Number(rawVersion);
  if (!Number.isSafeInteger(version)) redirect(`${path}?status=context_invalid`);
  if (rawDue) {
    const d = new Date(`${rawDue}T00:00:00Z`);
    if (Number.isNaN(d.valueOf()) || d.toISOString().slice(0, 10) !== rawDue) redirect(`${path}?status=context_invalid`);
  }
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect(`${path}?status=context_unavailable`);
  const normalized = description.trim() || null, dueOn = rawDue || null;
  const hash = createHash("sha256").update(JSON.stringify(["context", ctx.workspaceId, ctx.memberId, taskId, version, normalized, dueOn, "web"])).digest("hex");
  let result;
  try { result = await ctx.service.rpc("update_task_context", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_expected_version: version, p_description: normalized, p_due_on: dueOn, p_source: "web", p_operation_key: key, p_payload_hash: hash }); }
  catch { redirect(`${path}?status=context_unavailable`); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || result.data[0]?.task_id !== taskId) redirect(`${path}?status=${result.error?.code === "P0410" ? "conflict" : "context_unavailable"}`);
  revalidatePath(path); revalidatePath("/my-tasks");
  redirect(`${path}?status=updated`);
}

export async function reassignTask(form: FormData) {
  const taskId = form.get("taskId"), key = form.get("operationKey"), rawVersion = form.get("version"), rawAssignee = form.get("assigneeId");
  if (typeof taskId !== "string" || !uuid.test(taskId)) redirect("/my-tasks");
  const path = `/tasks/${taskId}`;
  if (typeof key !== "string" || !uuid.test(key) || typeof rawVersion !== "string" || !/^[1-9]\d{0,14}$/.test(rawVersion) || typeof rawAssignee !== "string" || (rawAssignee !== "" && !uuid.test(rawAssignee))) redirect(`${path}?status=assign_invalid`);
  const version = Number(rawVersion);
  if (!Number.isSafeInteger(version)) redirect(`${path}?status=assign_invalid`);
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect(`${path}?status=assign_unavailable`);
  const assignee = rawAssignee || null;
  const hash = createHash("sha256").update(JSON.stringify(["reassign", ctx.workspaceId, ctx.memberId, taskId, version, assignee, "web"])).digest("hex");
  let result;
  try { result = await ctx.service.rpc("reassign_task", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_expected_version: version, p_assignee_id: assignee, p_source: "web", p_operation_key: key, p_payload_hash: hash }); }
  catch { redirect(`${path}?status=assign_unavailable`); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || result.data[0]?.task_id !== taskId) redirect(`${path}?status=${result.error?.code === "P0410" ? "conflict" : "assign_unavailable"}`);
  if (process.env.SLACK_DISPATCH_ENABLED === "true") after(async () => { await dispatchNotifications(); });
  revalidatePath(path); revalidatePath("/my-tasks"); revalidatePath("/team");
  redirect(`${path}?status=assigned`);
}

export async function changeBlocker(form: FormData) {
  const taskId = form.get("taskId"), key = form.get("operationKey"), rawVersion = form.get("version"), transition = form.get("transition"), note = form.get("note");
  if (typeof taskId !== "string" || !uuid.test(taskId)) redirect("/my-tasks");
  const path = `/tasks/${taskId}`;
  if (typeof key !== "string" || !uuid.test(key) || typeof rawVersion !== "string" || !/^[1-9]\d{0,14}$/.test(rawVersion) || (transition !== "block" && transition !== "unblock") || typeof note !== "string" || !note.trim() || [...note.trim()].length > 2000 || note.includes("\0")) redirect(`${path}?status=block_invalid`);
  const version = Number(rawVersion);
  if (!Number.isSafeInteger(version)) redirect(`${path}?status=block_invalid`);
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect(`${path}?status=block_unavailable`);
  const normalized = note.trim();
  const hash = createHash("sha256").update(JSON.stringify([transition, ctx.workspaceId, ctx.memberId, taskId, version, normalized, "web"])).digest("hex");
  let result;
  try { result = await ctx.service.rpc("change_task_blocker", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_expected_version: version, p_transition: transition, p_note: normalized, p_source: "web", p_operation_key: key, p_payload_hash: hash }); }
  catch { redirect(`${path}?status=block_unavailable`); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || result.data[0]?.task_id !== taskId) redirect(`${path}?status=${result.error?.code === "P0410" ? "conflict" : "block_unavailable"}`);
  revalidatePath(path); revalidatePath("/my-tasks"); revalidatePath("/team");
  redirect(`${path}?status=${transition === "block" ? "blocked" : "unblocked"}`);
}
