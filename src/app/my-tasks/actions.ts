"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { dispatchNotifications } from "@/modules/slack/dispatch";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function completeTask(form: FormData) {
  const taskId = form.get("taskId"), rawVersion = form.get("version"), key = form.get("operationKey");
  if (typeof taskId !== "string" || !uuid.test(taskId) || typeof key !== "string" || !uuid.test(key) || typeof rawVersion !== "string" || !/^[1-9]\d{0,14}$/.test(rawVersion)) redirect("/my-tasks?status=invalid");
  const version = Number(rawVersion);
  if (!Number.isSafeInteger(version)) redirect("/my-tasks?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect("/my-tasks?status=unavailable");
  const hash = createHash("sha256").update(JSON.stringify(["complete", ctx.workspaceId, ctx.memberId, taskId, version, "web"])).digest("hex");
  let result;
  try {
    result = await ctx.service.rpc("complete_task_transaction", {
    p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_expected_version: version,
      p_source: "web", p_operation_key: key, p_payload_hash: hash,
    });
  } catch {
    redirect("/my-tasks?status=unavailable");
  }
  const { data, error } = result;
  if (error || !Array.isArray(data) || data.length !== 1 || data[0]?.task_id !== taskId) {
    const status = error?.code === "P0410" ? "conflict" : "unavailable";
    redirect(`/my-tasks?status=${status}`);
  }
  revalidatePath("/my-tasks");
  redirect("/my-tasks?status=completed");
}

export async function createPersonalTask(form: FormData) {
  const title = form.get("title"), key = form.get("operationKey"), assigneeId = form.get("assigneeId"), priority = form.get("priority"), projectId = form.get("projectId");
  if (typeof title !== "string" || !title.trim() || [...title.trim()].length > 200 || /[\r\n\x00-\x1f\x7f]/.test(title) || typeof key !== "string" || !uuid.test(key) || typeof assigneeId !== "string" || (assigneeId !== "" && !uuid.test(assigneeId)) || typeof priority !== "string" || !["low", "normal", "high", "urgent"].includes(priority) || typeof projectId !== "string" || !uuid.test(projectId)) redirect("/my-tasks?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect("/my-tasks?status=unavailable");
  const normalized = title.trim();
  const targetMember = assigneeId || null;
  const hash = createHash("sha256").update(JSON.stringify([ctx.workspaceId, projectId, ctx.memberId, targetMember, normalized, priority, "web"])).digest("hex");
  let result;
  try {
    result = await ctx.service.rpc("create_task_transaction", {
      p_workspace_id: ctx.workspaceId, p_project_id: projectId, p_actor_id: ctx.memberId,
      p_assignee_id: targetMember, p_title: normalized, p_priority: priority, p_source: "web",
      p_operation_key: key, p_payload_hash: hash,
    });
  } catch {
    redirect("/my-tasks?status=unavailable");
  }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || typeof result.data[0]?.task_id !== "string") redirect("/my-tasks?status=unavailable");
  if (process.env.SLACK_DISPATCH_ENABLED === "true") after(async () => { await dispatchNotifications(); });
  revalidatePath("/my-tasks");
  redirect(!targetMember ? "/my-tasks?status=unassigned" : targetMember === ctx.memberId ? "/my-tasks?status=created" : "/my-tasks?status=assigned");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function editTask(form: FormData) {
  const taskId = form.get("taskId"), rawVersion = form.get("version"), key = form.get("operationKey"), title = form.get("title"), priority = form.get("priority");
  if (typeof taskId !== "string" || !uuid.test(taskId) || typeof key !== "string" || !uuid.test(key) || typeof rawVersion !== "string" || !/^[1-9]\d{0,14}$/.test(rawVersion) || typeof title !== "string" || !title.trim() || [...title.trim()].length > 200 || /[\r\n\x00-\x1f\x7f]/.test(title) || typeof priority !== "string" || !["low", "normal", "high", "urgent"].includes(priority)) redirect("/my-tasks?status=invalid");
  const version = Number(rawVersion);
  if (!Number.isSafeInteger(version)) redirect("/my-tasks?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect("/my-tasks?status=unavailable");
  const normalized = title.trim();
  const hash = createHash("sha256").update(JSON.stringify(["edit", ctx.workspaceId, ctx.memberId, taskId, version, normalized, priority, "web"])).digest("hex");
  let result;
  try {
    result = await ctx.service.rpc("edit_task_details", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_expected_version: version, p_title: normalized, p_priority: priority, p_source: "web", p_operation_key: key, p_payload_hash: hash });
  } catch { redirect("/my-tasks?status=unavailable"); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || result.data[0]?.task_id !== taskId) redirect(`/my-tasks?status=${result.error?.code === "P0410" ? "conflict" : "unavailable"}`);
  revalidatePath("/my-tasks");
  revalidatePath("/team");
  redirect("/my-tasks?status=updated");
}

export async function transitionTask(form: FormData) {
  const taskId = form.get("taskId"), rawVersion = form.get("version"), key = form.get("operationKey"), transition = form.get("transition");
  if (typeof taskId !== "string" || !uuid.test(taskId) || typeof key !== "string" || !uuid.test(key) || typeof rawVersion !== "string" || !/^[1-9]\d{0,14}$/.test(rawVersion) || (transition !== "start" && transition !== "reopen")) redirect("/my-tasks?status=invalid");
  const version = Number(rawVersion);
  if (!Number.isSafeInteger(version)) redirect("/my-tasks?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect("/my-tasks?status=unavailable");
  const hash = createHash("sha256").update(JSON.stringify([transition, ctx.workspaceId, ctx.memberId, taskId, version, "web"])).digest("hex");
  let result;
  try { result = await ctx.service.rpc("transition_task_progress", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_task_id: taskId, p_expected_version: version, p_transition: transition, p_source: "web", p_operation_key: key, p_payload_hash: hash }); }
  catch { redirect("/my-tasks?status=unavailable"); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || result.data[0]?.task_id !== taskId) redirect(`/my-tasks?status=${result.error?.code === "P0410" ? "conflict" : "unavailable"}`);
  revalidatePath("/my-tasks"); revalidatePath("/team");
  redirect(`/my-tasks?status=${transition === "start" ? "started" : "reopened"}`);
}
