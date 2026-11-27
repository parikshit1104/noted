"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { completeTask, editTask, transitionTask } from "./actions";

export type Task = { id: string; title: string; status: string; priority: string; project_name: string; version: number; created_at: string; due_on: string | null };
type Filter = "open" | "all" | "completed" | "overdue";

export function TaskList({ tasks, operationKeys, today }: { tasks: Task[]; today: string; operationKeys: Record<string, { complete: string; edit: string; transition: string }> }) {
  const [filter, setFilter] = useState<Filter>("open");
  const [query, setQuery] = useState("");
  const counts = useMemo(() => ({ all: tasks.length, open: tasks.filter(t => t.status !== "completed").length, completed: tasks.filter(t => t.status === "completed").length, overdue: tasks.filter(t => t.status !== "completed" && t.due_on && t.due_on < today).length }), [tasks, today]);
  const visible = useMemo(() => tasks.filter(task => {
    if (filter === "open" && task.status === "completed") return false;
    if (filter === "completed" && task.status !== "completed") return false;
    if (filter === "overdue" && (task.status === "completed" || !task.due_on || task.due_on >= today)) return false;
    return `${task.title} ${task.project_name}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  }), [tasks, filter, query, today]);
  return <section className="task-section" aria-labelledby="task-list-heading">
    <div className="section-heading"><div><h2 id="task-list-heading">Your tasks <span className="task-count">{counts.all}</span></h2><p>Tasks assigned to you, across your projects.</p></div><span className="list-caption">Showing up to 50</span></div>
    <div className="task-toolbar">
      <div className="task-filters" aria-label="Filter tasks">
        {([ ["open", "Open"], ["overdue", "Overdue"], ["all", "All"], ["completed", "Completed"] ] as const).map(([value, label]) => <button key={value} type="button" className={filter === value ? "filter-button selected" : "filter-button"} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label} <span>{counts[value]}</span></button>)}
      </div>
      <label className="search-field"><span className="sr-only">Search tasks</span><span aria-hidden="true">⌕</span><input type="search" placeholder="Search tasks" value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    {visible.length === 0 ? <div className="empty-state"><div className="empty-icon" aria-hidden="true">✓</div><h3>{query ? "No matching tasks" : filter === "overdue" ? "No overdue tasks" : filter === "completed" ? "No completed tasks yet" : filter === "open" ? "You're all caught up" : "No tasks yet"}</h3><p>{query ? "Try a different search." : filter === "open" ? "Your open tasks will appear here." : "Tasks assigned to you will appear here."}</p></div> :
      <ul className="task-list">{visible.map(task => <li className={`task-row${task.status === "completed" ? " is-completed" : ""}`} key={task.id}>
        <span className="task-state-icon" aria-hidden="true">{task.status === "completed" ? "✓" : ""}</span>
        <div className="task-details"><strong><Link className="task-title-link" href={`/tasks/${task.id}`}>{task.title}</Link></strong><div className="task-meta"><span>{task.project_name}</span><span aria-hidden="true">·</span><span className={`status status-${task.status}`}>{task.status === "todo" ? "To do" : task.status.replaceAll("_", " ")}</span><span aria-hidden="true">·</span><span>{task.priority} priority</span>{task.due_on ? <><span aria-hidden="true">·</span><span className={task.status !== "completed" && task.due_on < today ? "due-overdue" : ""}>Due {task.due_on}</span></> : null}</div></div>
        <details className="edit-task"><summary>Edit <span className="sr-only">{task.title}</span></summary><form action={editTask} className="edit-task-form">
          <input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={operationKeys[task.id].edit} />
          <label>Title<input name="title" defaultValue={task.title} maxLength={200} required /></label>
          <label>Priority<select name="priority" defaultValue={task.priority}><option value="normal">Normal</option><option value="low">Low</option><option value="high">High</option><option value="urgent">Urgent</option></select></label>
          <button className="button button-primary" type="submit">Save changes</button>
        </form></details>
        {task.status === "todo" || task.status === "completed" ? <form action={transitionTask}>
          <input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={operationKeys[task.id].transition} /><input type="hidden" name="transition" value={task.status === "todo" ? "start" : "reopen"} />
          <button className="button button-secondary complete-button" type="submit">{task.status === "todo" ? "Start" : "Reopen"}<span className="sr-only"> {task.title}</span></button>
        </form> : null}
        {!['completed', 'blocked', 'in_review'].includes(task.status) ? <form action={completeTask}>
          <input type="hidden" name="taskId" value={task.id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={operationKeys[task.id].complete} />
          <button className="button button-secondary complete-button" type="submit">Complete <span className="sr-only">{task.title}</span></button>
        </form> : null}
      </li>)}</ul>}
  </section>;
}
