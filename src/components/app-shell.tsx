import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/my-tasks/actions";

type Section = "my-tasks" | "team" | "people" | "projects";
export function AppShell({ section, children }: { section: Section; title: string; children: ReactNode }) {
  const links: { section: Section; href: string; label: string }[] = [
    { section: "my-tasks", href: "/my-tasks", label: "My tasks" },
    { section: "team", href: "/team", label: "Team tasks" },
    { section: "projects", href: "/projects", label: "Projects" },
    { section: "people", href: "/people", label: "People" },
  ];
  return <div className="app-shell"><aside className="sidebar" aria-label="Workspace navigation">
    <Link className="brand" href="/"><span>noted<span className="brand-dot">.</span></span></Link>
    <nav className="navigation" aria-label="Main navigation">{links.map(link => <Link key={link.section} href={link.href} className={`nav-link${section === link.section ? " active" : ""}`} aria-current={section === link.section ? "page" : undefined}>{link.label}</Link>)}</nav>
    <div className="sidebar-note"><span>Noted Test workspace</span><form action={signOut}><button className="signout-button" type="submit">Sign out</button></form></div>
  </aside><div className="workspace-main">{children}</div></div>;
}
