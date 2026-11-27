import Link from "next/link";
import { Icon } from "@/components/icons";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { AppShell } from "@/components/app-shell";
import { createProject } from "./actions";

export const dynamic = "force-dynamic";
type Project = { id: string; name: string; restricted: boolean; task_count: number; open_count: number };
export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") return <main className="message-page"><div className="message-panel"><h1>Projects are temporarily unavailable</h1><Link href="/my-tasks">Back to my tasks</Link></div></main>;
  const { data, error } = await ctx.service.rpc("list_accessible_projects", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId });
  const { status } = await searchParams;
  const projects = (Array.isArray(data) ? data : []) as Project[];
  return <AppShell section="projects" title="Projects"><main className="task-content"><div className="page-heading"><p className="eyebrow">YOUR WORKSPACE</p><h1>Projects</h1><p className="page-description">The places where your team&apos;s work comes together.</p></div>
    {ctx.role === "admin" && process.env.PROJECT_ADMIN_ENABLED === "true" ? <section className="new-task-section" aria-labelledby="new-project-heading"><h2 id="new-project-heading">Create a project</h2><p>Workspace projects are visible to active members. Restricted projects initially include only you.</p>
      {status === "created" ? <div className="feedback success" role="status">Project created.</div> : null}{status === "exists" ? <div className="feedback error" role="alert">A project with that name already exists.</div> : null}{status === "invalid" || status === "unavailable" ? <div className="feedback error" role="alert">Could not create the project. Check its details and try again.</div> : null}
      <form action={createProject} className="new-task-form"><label className="sr-only" htmlFor="project-name">Project name</label><input id="project-name" name="name" required maxLength={200} placeholder="Project name" /><label className="sr-only" htmlFor="project-visibility">Visibility</label><select id="project-visibility" name="visibility" defaultValue="workspace"><option value="workspace">Workspace</option><option value="restricted">Restricted</option></select><button className="button button-primary" type="submit">Create project</button></form></section> : null}
    <section className="task-section" aria-labelledby="projects-heading"><div className="section-heading"><div><h2 id="projects-heading">Your projects <span className="task-count">{projects.length}</span></h2><p>Only projects you can access are shown.</p></div><span className="list-caption">Showing up to 100</span></div>
      {error || !Array.isArray(data) ? <div className="feedback error" role="alert">Projects are unavailable. Please try again.</div> : projects.length === 0 ? <div className="empty-state"><h3>No projects yet</h3><p>Projects available to you will appear here.</p></div> : <ul className="project-grid">{projects.map(project => <li className="project-card" key={project.id}><div className="project-card-top"><span className="project-icon"><Icon name="folder" /></span><span className="project-access">{project.restricted ? "Restricted" : "Workspace"}</span></div><h3>{project.name}</h3><p>{project.open_count} open · {project.task_count} total</p><div className="project-progress" aria-label={`${project.task_count - project.open_count} completed of ${project.task_count} tasks`}><span style={{ width: `${project.task_count ? (project.task_count - project.open_count) / project.task_count * 100 : 0}%` }} /></div><div className="progress-legend"><span><i className="progress-done" />{project.task_count - project.open_count} done</span><span><i className="progress-todo" />{project.open_count} open</span></div></li>)}</ul>}
    </section></main></AppShell>;
}
