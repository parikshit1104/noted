import Link from "next/link";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { AppShell } from "@/components/app-shell";
import { TeamTaskList, type TeamTask } from "./team-task-list";

export const dynamic = "force-dynamic";


export default async function TeamPage() {
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") return <main className="message-page"><div className="message-panel"><h1>Team tasks are temporarily unavailable</h1><Link href="/my-tasks">Back to my tasks</Link></div></main>;
  const { data, error } = await ctx.service.rpc("list_workspace_tasks", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId });
  if (error || !Array.isArray(data)) return <main className="message-page"><div className="message-panel"><h1>Team tasks are temporarily unavailable</h1><Link href="/team">Try again</Link></div></main>;
  const tasks = data as TeamTask[];
  return <AppShell section="team" title="Team tasks">
      <main className="task-content"><div className="page-heading"><p className="eyebrow">YOUR WORKSPACE</p><h1>Team tasks</h1><p className="page-description">Work across the projects you can access.</p></div>
        <TeamTaskList tasks={tasks} currentSlackId={ctx.slackUserId} /></main></AppShell>;
}
