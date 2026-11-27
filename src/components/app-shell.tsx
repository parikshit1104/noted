import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/my-tasks/actions";

type Section = "my-tasks" | "team" | "people" | "projects";
export function AppShell({ section, title, children }: { section: Section; title: string; children: ReactNode }) {
  return <div className="app-shell"><aside className="sidebar" aria-label="Workspace navigation">
    <Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">n</span><span>noted<span className="brand-dot">.</span></span></Link>
    <div className="workspace-label">WORKSPACE</div><div className="workspace-name"><span className="workspace-icon" aria-hidden="true">N</span><span><strong>Noted Test</strong><small>Test workspace</small></span></div>
    <nav className="navigation" aria-label="Main navigation">
      <Link className={`nav-link${section === "my-tasks" ? " active" : ""}`} href="/my-tasks" aria-current={section === "my-tasks" ? "page" : undefined}><span className="nav-icon" aria-hidden="true">☑</span>My tasks</Link>
      <Link className={`nav-link${section === "team" ? " active" : ""}`} href="/team" aria-current={section === "team" ? "page" : undefined}><span className="nav-icon" aria-hidden="true">◫</span>Team tasks</Link>
      <Link className={`nav-link${section === "projects" ? " active" : ""}`} href="/projects" aria-current={section === "projects" ? "page" : undefined}><span className="nav-icon" aria-hidden="true">▧</span>Projects</Link>
      <Link className={`nav-link${section === "people" ? " active" : ""}`} href="/people" aria-current={section === "people" ? "page" : undefined}><span className="nav-icon" aria-hidden="true">◎</span>People</Link>
    </nav>
    <div className="sidebar-note"><span>Signed in to your workspace</span><form action={signOut}><button className="signout-button" type="submit">Sign out</button></form></div>
  </aside><div className="workspace-main"><header className="topbar"><span className="topbar-workspace">Noted Test</span><span className="topbar-divider" aria-hidden="true">/</span><span>{title}</span><span className="test-label">Test workspace</span></header>{children}</div></div>;
}
