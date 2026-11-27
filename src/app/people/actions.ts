"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";

export async function approveMember(form: FormData) {
  if (process.env.MEMBER_PROVISIONING_ENABLED !== "true") redirect("/people?status=unavailable");
  const slackId = form.get("slackId");
  if (typeof slackId !== "string" || !/^[UW][A-Z0-9]{2,30}$/.test(slackId)) redirect("/people?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind !== "ok" || ctx.role !== "admin") redirect("/people?status=unavailable");
  let result;
  try { result = await ctx.service.rpc("approve_workspace_member", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_slack_user_id: slackId }); }
  catch { redirect("/people?status=unavailable"); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1) redirect("/people?status=unavailable");
  revalidatePath("/people"); revalidatePath("/my-tasks");
  redirect(result.data[0].created === true ? "/people?status=approved" : "/people?status=exists");
}
