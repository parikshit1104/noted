"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";

export async function createProject(form: FormData) {
  if (process.env.PROJECT_ADMIN_ENABLED !== "true") redirect("/projects?status=unavailable");
  const name = form.get("name"), visibility = form.get("visibility");
  if (typeof name !== "string" || !name.trim() || [...name.trim()].length > 200 || /[\r\n\x00-\x1f\x7f]/.test(name) || (visibility !== "workspace" && visibility !== "restricted")) redirect("/projects?status=invalid");
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind !== "ok" || ctx.role !== "admin") redirect("/projects?status=unavailable");
  let result;
  try { result = await ctx.service.rpc("create_workspace_project", { p_workspace_id: ctx.workspaceId, p_actor_id: ctx.memberId, p_name: name.trim(), p_restricted: visibility === "restricted" }); }
  catch { redirect("/projects?status=unavailable"); }
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1) redirect("/projects?status=unavailable");
  revalidatePath("/projects");
  redirect(result.data[0].created === true ? "/projects?status=created" : "/projects?status=exists");
}
