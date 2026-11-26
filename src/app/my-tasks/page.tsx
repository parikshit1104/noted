import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { completeTask, createPersonalTask } from "./actions";

export const dynamic = "force-dynamic";
type Task = { id: string; title: string; status: string; priority: string; project_name: string; version: number };

export default async function MyTasks({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") return <main className="message-page"><div className="message-panel"><span className="brand-mark">n</span><h1>Tasks are temporarily unavailable</h1><p>Check your connection and try again.</p><Link className="button button-secondary" href="/login">Back to sign in</Link></div></main>;
  const { data, error } = await ctx.service.rpc("list_my_tasks", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId });
  if (error || !Array.isArray(data)) return <main className="message-page"><div className="message-panel"><span className="brand-mark">n</span><h1>Tasks are temporarily unavailable</h1><p>Check your connection and try again.</p><Link className="button button-secondary" href="/my-tasks">Try again</Link></div></main>;
  const tasks = data as Task[];
  const { status } = await searchParams;
  const openCount = tasks.filter(task => task.status !== "completed").length;
  return <div className="app-shell">
    <aside className="sidebar" aria-label="Workspace navigation">
      <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">n</span><span>noted<span className="brand-dot">.</span></span></Link>
      <div className="workspace-label">WORKSPACE</div>
      <div className="workspace-name"><span className="workspace-icon" aria-hidden="true">N</span><span><strong>Noted Test</strong><small>Test workspace</small></span></div>
      <nav className="navigation" aria-label="Main navigation"><Link className="nav-link active" href="/my-tasks" aria-current="page"><span className="nav-icon" aria-hidden="true">☑</span>My tasks</Link></nav>
      <div className="sidebar-note">From conversation<br />to completion.</div>
    </aside>
    <div className="workspace-main">
      <header className="topbar"><span className="topbar-workspace">Noted Test</span><span className="topbar-divider" aria-hidden="true">/</span><span>My tasks</span><span className="test-label">Test workspace</span></header>
      <main className="task-content">
        <div className="page-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h1>My tasks</h1><p className="page-description">Keep track of the work assigned to you.</p></div></div>
        {status === "created" ? <div className="feedback success" role="status">Task created.</div> : null}
        {status === "completed" ? <div className="feedback success" role="status">Task completed.</div> : null}
        {status === "conflict" ? <div className="feedback error" role="alert">This task changed. Review its current status and try again.</div> : null}
        {status === "unavailable" || status === "invalid" ? <div className="feedback error" role="alert">The task could not be updated. Check the details and try again.</div> : null}
        <section className="new-task-section" aria-labelledby="new-task-heading">
          <div><h2 id="new-task-heading">Add a task</h2><p>Capture something you need to get done.</p></div>
          <form className="new-task-form" action={createPersonalTask}>
            <label className="sr-only" htmlFor="task-title">Task title</label>
            <input id="task-title" name="title" placeholder="What needs to be done?" required maxLength={200} />
            <input type="hidden" name="operationKey" value={randomUUID()} />
            <button className="button button-primary" type="submit"><span aria-hidden="true">+</span> Add task</button>
          </form>
          <p className="form-hint">Assigned to you · General · Normal priority</p>
        </section>
        <section className="task-section" aria-labelledby="task-list-heading">
          <div className="section-heading"><div><h2 id="task-list-heading">Your tasks <span className="task-count">{tasks.length}</span></h2><p>{openCount === 1 ? "1 task open" : `${openCount} tasks open`}</p></div><span className="list-caption">Showing up to 50</span></div>
          {tasks.length === 0 ? <div className="empty-state"><div className="empty-icon" aria-hidden="true">✓</div><h3>No tasks yet</h3><p>Tasks assigned to you will appear here. Add one above to get started.</p></div> :
            <ul className="task-list">{tasks.map(task => <li className={`task-row${task.status === "completed" ? " is-completed" : ""}`} key={task.id}>
              <span className="task-state-icon" aria-hidden="true">{task.status === "completed" ? "✓" : ""}</span>
              <div className="task-details"><strong>{task.title}</strong><div className="task-meta"><span>{task.project_name}</span><span aria-hidden="true">·</span><span className={`status status-${task.status}`}>{task.status.replaceAll("_", " ")}</span><span aria-hidden="true">·</span><span>{task.priority} priority</span></div></div>
              {!['completed', 'blocked', 'in_review'].includes(task.status) ? <form action={completeTask}>
                <input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={randomUUID()} />
                <button className="button button-secondary complete-button" type="submit">Complete <span className="sr-only">{task.title}</span></button>
              </form> : null}
            </li>)}</ul>}
        </section>
      </main>
    </div>
  </div>;
}
