import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/my-tasks/actions";

function NavIcon({ name }: { name: "tasks" | "team" | "projects" | "people" }) {
  const paths = {
    tasks: <><rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 12 2.5 2.5L16 9"/></>,
    team: <><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 9h18M9 9v11"/></>,
    projects: <><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h4l2 2h7A2.5 2.5 0 0 1 21 10.5v7A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z"/></>,
    people: <><circle cx="9" cy="8" r="3"/><path d="M3.5 19v-1.2a5.5 5.5 0 0 1 11 0V19M16 5.5a3 3 0 0 1 0 5.8M17 13a4.5 4.5 0 0 1 3.5 4.4V19"/></>,
  };
  return <svg className="nav-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
type Section = "my-tasks" | "team" | "people" | "projects";
export function AppShell({ section, title, children }: { section: Section; title: string; children: ReactNode }) {
  return <div className="app-shell"><aside className="sidebar" aria-label="Workspace navigation">
    <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">n</span><span>noted<span className="brand-dot">.</span></span></Link>
    <div className="workspace-label">WORKSPACE</div><div className="workspace-name"><span className="workspace-icon" aria-hidden="true">N</span><span><strong>Noted Test</strong><small>Test workspace</small></span></div>
    <nav className="navigation" aria-label="Main navigation">
      <Link className={`nav-link${section === "my-tasks" ? " active" : ""}`} href="/my-tasks" aria-current={section === "my-tasks" ? "page" : undefined}><NavIcon name="tasks" />My tasks</Link>
      <Link className={`nav-link${section === "team" ? " active" : ""}`} href="/team" aria-current={section === "team" ? "page" : undefined}><NavIcon name="team" />Team tasks</Link>
      <Link className={`nav-link${section === "projects" ? " active" : ""}`} href="/projects" aria-current={section === "projects" ? "page" : undefined}><NavIcon name="projects" />Projects</Link>
      <Link className={`nav-link${section === "people" ? " active" : ""}`} href="/people" aria-current={section === "people" ? "page" : undefined}><NavIcon name="people" />People</Link>
    </nav>
    <div className="sidebar-note"><span className="sidebar-note-title">Made for momentum</span><span>Keep the work moving, together.</span><form action={signOut}><button className="signout-button" type="submit">Sign out</button></form></div>
  </aside><div className="workspace-main"><header className="topbar"><span className="topbar-workspace">Noted Test</span><span className="topbar-divider" aria-hidden="true">/</span><span>{title}</span><span className="test-label">Test workspace</span></header>{children}</div></div>;
}
