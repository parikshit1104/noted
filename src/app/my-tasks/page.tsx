import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { createPersonalTask } from "./actions";
import { AppShell } from "@/components/app-shell";
import { TaskList, type Task } from "./task-list";

export const dynamic = "force-dynamic";

export default async function MyTasks({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") return <main className="message-page"><div className="message-panel"><span className="brand-mark">n</span><h1>Tasks are temporarily unavailable</h1><p>Check your connection and try again.</p><Link className="button button-secondary" href="/login">Back to sign in</Link></div></main>;
  const [taskResult, memberResult, projectResult] = await Promise.all([
    ctx.service.rpc("list_my_tasks_with_due", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId }),
    ctx.service.rpc("list_workspace_members", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId }),
    ctx.service.rpc("list_accessible_projects", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId }),
  ]);
  const { data, error } = taskResult;
  if (error || !Array.isArray(data)) return <main className="message-page"><div className="message-panel"><span className="brand-mark">n</span><h1>Tasks are temporarily unavailable</h1><p>Check your connection and try again.</p><Link className="button button-secondary" href="/my-tasks">Try again</Link></div></main>;
  const tasks = data as Task[];
  const membersError = memberResult.error || !Array.isArray(memberResult.data);
  const members = (Array.isArray(memberResult.data) ? memberResult.data : []) as { id: string; slack_user_id: string }[];
  const projects = (Array.isArray(projectResult.data) ? projectResult.data : []) as { id: string; name: string }[];
  const { status } = await searchParams;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const openCount = tasks.filter(task => task.status !== "completed").length;
  const overdueCount = tasks.filter(task => task.status !== "completed" && task.due_on && task.due_on < today).length;
  const completedCount = tasks.filter(task => task.status === "completed").length;
  return <AppShell section="my-tasks" title="My tasks">
      <main className="task-content">
        <div className="page-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h1>My tasks</h1><p className="page-description">Keep track of the work assigned to you.</p></div></div>
        <div className="overview-strip" aria-label="Task overview"><div><span className="overview-label">On your plate</span><strong>{openCount}</strong><small>Open tasks</small></div><div><span className="overview-label">Needs attention</span><strong>{overdueCount}</strong><small>Overdue tasks</small></div><div><span className="overview-label">Making progress</span><strong>{completedCount}</strong><small>Completed tasks</small></div></div>
        {status === "created" ? <div className="feedback success" role="status">Task created and assigned to you.</div> : null}
        {status === "assigned" ? <div className="feedback success" role="status">Task created and assigned to your teammate.</div> : null}
        {status === "unassigned" ? <div className="feedback success" role="status">Unassigned task created. You can find it in Team tasks.</div> : null}
        {status === "started" ? <div className="feedback success" role="status">Task started.</div> : null}
        {status === "reopened" ? <div className="feedback success" role="status">Task reopened.</div> : null}
        {status === "updated" ? <div className="feedback success" role="status">Task updated.</div> : null}
        {status === "completed" ? <div className="feedback success" role="status">Task completed.</div> : null}
        {status === "conflict" ? <div className="feedback error" role="alert">This task changed. Review its current status and try again.</div> : null}
        {status === "unavailable" || status === "invalid" ? <div className="feedback error" role="alert">The task could not be updated. Check the details and try again.</div> : null}
        <section className="new-task-section" aria-labelledby="new-task-heading">
          <div><h2 id="new-task-heading">Add a task</h2><p>Capture something you need to get done.</p></div>
          {projectResult.error || !Array.isArray(projectResult.data) || projects.length === 0 ? <p className="feedback error" role="alert">No accessible projects are available. Please try again later.</p> : <form className="new-task-form" action={createPersonalTask}>
            <label className="sr-only" htmlFor="task-title">Task title</label>
            <input id="task-title" name="title" placeholder="What needs to be done?" required maxLength={200} />
            <input type="hidden" name="operationKey" value={randomUUID()} />
            <label className="sr-only" htmlFor="assignee">Assignee</label>
            <select id="assignee" name="assigneeId" defaultValue={ctx.memberId} aria-label="Assignee">
              <option value={ctx.memberId}>Assign to me</option><option value="">Unassigned</option>
              {!membersError && members?.filter(member => member.id !== ctx.memberId).map(member => <option key={member.id} value={member.id}>{member.slack_user_id}</option>)}
            </select>
            <label className="sr-only" htmlFor="project">Project</label><select id="project" name="projectId" defaultValue={projects.find(project => project.name === "General")?.id ?? projects[0]?.id} aria-label="Project">{projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}</select>
            <label className="sr-only" htmlFor="priority">Priority</label>
            <select id="priority" name="priority" defaultValue="normal" aria-label="Priority"><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select>
            <button className="button button-primary" type="submit"><span aria-hidden="true">+</span> Add task</button>
          </form>}
          <p className="form-hint">{membersError ? "Member list unavailable; you can still assign a task to yourself." : "Members are shown by Slack ID"}</p>
        </section>
        <TaskList today={today} tasks={tasks} operationKeys={Object.fromEntries(tasks.map(task => [task.id, { complete: randomUUID(), edit: randomUUID(), transition: randomUUID() }]))} />
      </main>
  </AppShell>;
}
