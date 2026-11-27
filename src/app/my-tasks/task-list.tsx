"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { completeTask, editTask, transitionTask } from "./actions";

export type Task = { id: string; title: string; status: string; priority: string; project_name: string; version: number; created_at: string; due_on: string | null };
type Filter = "open" | "all" | "completed" | "overdue";
const groups = [ { status: "in_progress", label: "In progress", empty: "Nothing in motion yet. Start a task to bring it here." }, { status: "todo", label: "To do", empty: "No tasks to do." }, { status: "blocked", label: "Blocked", empty: "No blocked tasks." }, { status: "in_review", label: "In review", empty: "No tasks in review." }, { status: "completed", label: "Done", empty: "Completed tasks will appear here." } ];
export function TaskList({ tasks, operationKeys, today }: { tasks: Task[]; today: string; operationKeys: Record<string, { complete: string; edit: string; transition: string }> }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const counts = useMemo(() => ({ all: tasks.length, open: tasks.filter(t => t.status !== "completed").length, completed: tasks.filter(t => t.status === "completed").length, overdue: tasks.filter(t => t.status !== "completed" && t.due_on && t.due_on < today).length }), [tasks, today]);
  const visible = useMemo(() => tasks.filter(task => {
    if (filter === "open" && task.status === "completed") return false;
    if (filter === "completed" && task.status !== "completed") return false;
    if (filter === "overdue" && (task.status === "completed" || !task.due_on || task.due_on >= today)) return false;
    return `${task.title} ${task.project_name}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  }), [tasks, filter, query, today]);
  const visibleGroups = groups.filter(group => (filter === "all" && !query && ["in_progress", "todo", "completed"].includes(group.status)) || visible.some(task => task.status === group.status));
  return <section className="task-section" aria-labelledby="task-list-heading">
    <div className="task-toolbar"><h2 id="task-list-heading" className="sr-only">Your tasks</h2><div className="task-filters" aria-label="Filter tasks">
      {([ ["all", "All"], ["open", "Open"], ["overdue", "Overdue"], ["completed", "Completed"] ] as const).map(([value, label]) => <button key={value} type="button" className={filter === value ? "filter-button selected" : "filter-button"} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} <span>{counts[value]}</span></button>)}
    </div><label className="search-field"><span className="sr-only">Search tasks</span><Icon name="search" /><input type="search" placeholder="Search tasks" value={query} onChange={event => setQuery(event.target.value)} /></label></div>
    <p className="list-caption">Showing up to 50 recent tasks</p>
    {visibleGroups.length === 0 ? <div className="empty-state"><h3>No matching tasks</h3><p>Try a different search or filter.</p></div> : visibleGroups.map(group => {
      const items = visible.filter(task => task.status === group.status);
      return <section className="task-group" key={group.status} aria-label={group.label}><div className="group-heading"><h3 className={`status-pill status-pill-${group.status}`}>{group.label}</h3><span>{items.length}</span></div>
        {!items.length ? <p className="group-empty">{group.empty}</p> : <ul className="task-list">{items.map(task => <li className={`task-row${task.status === "completed" ? " is-completed" : ""}`} key={task.id}>
          <span className="task-state-icon" aria-hidden="true">{task.status === "completed" ? <Icon name="check" /> : null}</span>
          <div className="task-details"><strong><Link className="task-title-link" href={`/tasks/${task.id}`}>{task.title}</Link></strong><div className="task-meta"><span className="project-tag">{task.project_name}</span><span className="task-priority"><span className={`priority-indicator priority-${task.priority}`} aria-hidden="true"><i /><i /><i /></span>{task.priority}</span>{task.due_on ? <span className={task.status !== "completed" && task.due_on < today ? "due-overdue" : ""}>Due {task.due_on}</span> : null}</div></div>
          <details className="edit-task"><summary>Edit <span className="sr-only">{task.title}</span></summary><form action={editTask} className="edit-task-form"><input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={operationKeys[task.id].edit} /><label>Title<input name="title" defaultValue={task.title} maxLength={200} required /></label><label>Priority<select name="priority" defaultValue={task.priority}><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select></label><button className="button button-primary" type="submit">Save changes</button></form></details>
          {task.status === "todo" || task.status === "completed" ? <form action={transitionTask}><input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={operationKeys[task.id].transition} /><input type="hidden" name="transition" value={task.status === "todo" ? "start" : "reopen"} /><button className="button button-secondary complete-button" type="submit">{task.status === "todo" ? "Start" : "Reopen"}<span className="sr-only"> {task.title}</span></button></form> : null}
          {!['completed', 'blocked', 'in_review'].includes(task.status) ? <form action={completeTask}><input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={operationKeys[task.id].complete} /><button className="button button-primary complete-button" type="submit">Complete <span className="sr-only">{task.title}</span></button></form> : null}
        </li>)}</ul>}
      </section>;
    })}
  </section>;
}
