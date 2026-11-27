"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export type TeamTask = { id: string; title: string; priority: string; status: string; project_name: string; assignee_slack_id: string | null; creator_slack_id: string; created_at: string };
export function TeamTaskList({ tasks, currentSlackId }: { tasks: TeamTask[]; currentSlackId: string }) {
  const [mine, setMine] = useState(false);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => tasks.filter(task => (!mine || task.creator_slack_id === currentSlackId) && `${task.title} ${task.project_name} ${task.assignee_slack_id ?? ""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [tasks, currentSlackId, mine, query]);
  return <section className="task-section" aria-labelledby="team-heading"><div className="section-heading"><div><h2 id="team-heading">Team tasks <span className="task-count">{tasks.length}</span></h2><p>Members are identified by their Slack IDs for now.</p></div><span className="list-caption">Showing up to 50</span></div>
    <div className="task-toolbar"><div className="task-filters" aria-label="Filter team tasks"><button type="button" className={!mine ? "filter-button selected" : "filter-button"} aria-pressed={!mine} onClick={() => setMine(false)}>All</button><button type="button" className={mine ? "filter-button selected" : "filter-button"} aria-pressed={mine} onClick={() => setMine(true)}>Created by me</button></div><label className="search-field"><span className="sr-only">Search team tasks</span><span aria-hidden="true">⌕</span><input type="search" placeholder="Search tasks" value={query} onChange={e => setQuery(e.target.value)} /></label></div>
    {shown.length === 0 ? <div className="empty-state"><div className="empty-icon" aria-hidden="true">✓</div><h3>No tasks to show</h3><p>{query || mine ? "Try another filter or search." : "Tasks from projects you can access will appear here."}</p></div> : <ul className="task-list">{shown.map(task => <li className={`task-row${task.status === "completed" ? " is-completed" : ""}`} key={task.id}><span className="task-state-icon" aria-hidden="true">{task.status === "completed" ? "✓" : ""}</span><div className="task-details"><strong><Link className="task-title-link" href={`/tasks/${task.id}`}>{task.title}</Link></strong><div className="task-meta"><span>{task.project_name}</span><span aria-hidden="true">·</span><span>{task.status === "todo" ? "To do" : task.status.replaceAll("_", " ")}</span><span aria-hidden="true">·</span><span>{task.priority} priority</span></div></div><span className="assignee-label">{task.assignee_slack_id ?? "Unassigned"}</span></li>)}</ul>}
  </section>;
}
