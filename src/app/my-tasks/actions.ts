"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { dispatchNotifications } from "@/modules/slack/dispatch";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";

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
  const title = form.get("title"), key = form.get("operationKey");
  if (typeof title !== "string" || !title.trim() || [...title.trim()].length > 200 || /[\r\n\x00-\x1f\x7f]/.test(title) || typeof key !== "string" || !uuid.test(key)) redirect("/my-tasks?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") redirect("/my-tasks?status=unavailable");
  const { data: project, error: projectError } = await ctx.service.from("projects").select("id")
    .eq("workspace_id", ctx.workspaceId).eq("name", "General").is("archived_at", null).maybeSingle();
  if (projectError || !project) redirect("/my-tasks?status=unavailable");
  const normalized = title.trim();
  const hash = createHash("sha256").update(JSON.stringify([ctx.workspaceId, project.id, ctx.memberId, ctx.memberId, normalized, "normal", "web"])).digest("hex");
  let result;
  try {
    result = await ctx.service.rpc("create_task_transaction", {
      p_workspace_id: ctx.workspaceId, p_project_id: project.id, p_actor_id: ctx.memberId,
      p_assignee_id: ctx.memberId, p_title: normalized, p_priority: "normal", p_source: "web",
      p_operation_key: key, p_payload_hash: hash,
    });
  } catch {
    redirect("/my-tasks?status=unavailable");
  }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || typeof result.data[0]?.task_id !== "string") redirect("/my-tasks?status=unavailable");
  if (process.env.SLACK_DISPATCH_ENABLED === "true") after(async () => { await dispatchNotifications(); });
  revalidatePath("/my-tasks");
  redirect("/my-tasks?status=created");
}
