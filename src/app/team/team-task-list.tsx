"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";

export type TeamTask = { id: string; title: string; priority: string; status: string; project_name: string; assignee_slack_id: string | null; creator_slack_id: string; created_at: string };
const columns = [
  { status: "todo", label: "To do" }, { status: "in_progress", label: "In progress" },
  { status: "blocked", label: "Blocked" }, { status: "in_review", label: "In review" },
  { status: "completed", label: "Done" },
];
export function TeamTaskList({ tasks, currentSlackId }: { tasks: TeamTask[]; currentSlackId: string }) {
  const [mine, setMine] = useState(false);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => tasks.filter(task => (!mine || task.creator_slack_id === currentSlackId) && `${task.title} ${task.project_name} ${task.assignee_slack_id ?? ""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [tasks, currentSlackId, mine, query]);
  const visibleColumns = columns.filter(col => ["todo", "in_progress", "completed"].includes(col.status) || shown.some(task => task.status === col.status));
  return <section className="team-section" aria-label="Team task board">
    <div className="board-toolbar"><div className="board-filters" aria-label="Filter team tasks"><button type="button" className={!mine ? "board-filter selected" : "board-filter"} aria-pressed={!mine} onClick={() => setMine(false)}>All</button><button type="button" className={mine ? "board-filter selected" : "board-filter"} aria-pressed={mine} onClick={() => setMine(true)}>Created by me</button></div><label className="board-search"><span className="sr-only">Search team tasks</span><Icon name="search" /><input type="search" placeholder="Search tasks" value={query} onChange={e => setQuery(e.target.value)} /></label></div>
    <p className="list-caption board-caption">Showing up to 50 recent tasks</p>
    <div className="team-board">{visibleColumns.map(column => {
      const items = shown.filter(task => task.status === column.status);
      return <section className="board-column" key={column.status} aria-label={column.label}><div className="group-heading"><h2 className={`status-pill status-pill-${column.status}`}>{column.label}</h2><span>{items.length}</span></div>{items.length ? <ul className="board-cards">{items.map(task => <li key={task.id} className={`board-card${task.status === "completed" ? " is-completed" : ""}`}><Link href={`/tasks/${task.id}`} className="board-card-title">{task.title}</Link><div className="board-card-meta"><span className={`priority-indicator priority-${task.priority}`} aria-hidden="true"><i /><i /><i /></span><span>{task.priority}</span><span className="board-assignee">{task.assignee_slack_id === currentSlackId ? "You" : task.assignee_slack_id ?? "Unassigned"}</span></div></li>)}</ul> : <p className="board-empty">{column.status === "in_progress" ? "Nothing in motion" : "No tasks here yet"}</p>}</section>;
    })}</div>
  </section>;
}
