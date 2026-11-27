import Link from "next/link";
import { Icon } from "@/components/icons";
import { randomUUID } from "node:crypto";
import { addComment, updateContext, reassignTask, changeBlocker } from "./actions";
import { notFound, redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Activity = { action: string; source: string; created_at: string; actor_slack_id: string };
type Blocker = { id: string; reason: string; created_at: string; resolved_at: string | null; resolution: string | null };
type Comment = { id: string; body: string; author_slack_id: string; created_at: string };
type Detail = { id: string; title: string; priority: string; status: string; project_name: string; assignee_slack_id: string | null; creator_slack_id: string; created_at: string; activity: Activity[]; description: string | null; due_on: string | null; version: number };
const actions: Record<string, string> = { created: "created this task", completed: "completed this task", edited: "updated the task details", start: "started work", reopen: "reopened this task", commented: "added a comment", context_updated: "updated task context", block: "marked this task blocked", unblock: "resolved a blocker", reassigned: "changed the assignee" };
const date = (value: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value));
export default async function TaskPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ status?: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) notFound();
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") return <main className="message-page"><div className="message-panel"><h1>Task is temporarily unavailable</h1><Link href="/my-tasks">Back to my tasks</Link></div></main>;
  const [detailResult, commentsResult, membersResult, blockersResult] = await Promise.all([
    ctx.service.rpc("get_task_detail", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId, p_task_id: id }),
    ctx.service.rpc("list_task_comments", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId, p_task_id: id }),
    ctx.service.rpc("list_workspace_members", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId }),
    ctx.service.rpc("list_task_blockers", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId, p_task_id: id }),
  ]);
  const { data, error } = detailResult;
  if (error) return <main className="message-page"><div className="message-panel"><h1>Task is temporarily unavailable</h1><Link href="/my-tasks">Back to my tasks</Link></div></main>;
  if (!Array.isArray(data) || data.length !== 1) notFound();
  const task = data[0] as Detail;
  const comments = (Array.isArray(commentsResult.data) ? commentsResult.data : []) as Comment[];
  const { status: feedback } = await searchParams;
  const blockers = (Array.isArray(blockersResult.data) ? blockersResult.data : []) as Blocker[];
  const members = (Array.isArray(membersResult.data) ? membersResult.data : []) as { id: string; slack_user_id: string }[];
  const currentAssignee = members.find(member => member.slack_user_id === task.assignee_slack_id)?.id ?? "";
  return <AppShell section="team" title="Task details"><main className="task-content"><Link className="detail-back" href="/team"><Icon name="arrow-left" /> All team tasks</Link><div className="page-heading"><p className="eyebrow">{task.project_name}</p><h1 className="detail-title">{task.title}</h1><p className="page-description">Created {date(task.created_at)}</p></div>
    {feedback === "conflict" ? <div className="feedback error" role="alert">This task changed. Review the latest details and try again.</div> : null}
    <div className="detail-grid"><section className="detail-panel" aria-labelledby="details-heading"><h2 id="details-heading">Details</h2><dl className="detail-list"><div><dt>Status</dt><dd>{task.status === "todo" ? "To do" : task.status.replaceAll("_", " ")}</dd></div><div><dt>Priority</dt><dd>{task.priority}</dd></div><div><dt>Assignee</dt><dd>{task.assignee_slack_id ?? "Unassigned"}</dd></div><div><dt>Created by</dt><dd>{task.creator_slack_id}</dd></div><div><dt>Project</dt><dd>{task.project_name}</dd></div><div><dt>Due date</dt><dd>{task.due_on ?? "No due date"}</dd></div></dl><p className="form-hint">Members are identified by their Slack IDs.</p></section>
    <section className="detail-panel" aria-labelledby="activity-heading"><h2 id="activity-heading">Activity</h2><p className="page-description">Recent changes to this task.</p>{task.activity.length ? <ol className="activity-list">{task.activity.map((item, index) => <li key={`${item.created_at}-${index}`}><span className="activity-dot" aria-hidden="true" /><div><strong>{item.actor_slack_id}</strong> {actions[item.action] ?? "updated this task"}<small>{date(item.created_at)} · {item.source}</small></div></li>)}</ol> : <p className="page-description activity-empty">No activity recorded yet.</p>}<p className="form-hint">Showing up to 100 entries · Asia/Kolkata</p></section></div>
    <section className="detail-panel comments-panel" aria-labelledby="blockers-heading"><h2 id="blockers-heading">Blockers</h2><p className="page-description">Record what is holding up this task and how it was resolved.</p>
      {feedback === "blocked" || feedback === "unblocked" ? <div className="feedback success" role="status">{feedback === "blocked" ? "Task marked blocked." : "Blocker resolved."}</div> : null}
      {feedback === "block_invalid" || feedback === "block_unavailable" ? <div className="feedback error" role="alert">Could not update the blocker. Check the details and try again.</div> : null}
      {blockersResult.error || !Array.isArray(blockersResult.data) ? <p className="feedback error" role="alert">Blocker history is temporarily unavailable.</p> : <>
        {blockers.length ? <ol className="comment-list">{blockers.map(blocker => <li key={blocker.id}><div className="comment-meta"><strong>{blocker.resolved_at ? "Resolved" : "Blocked"}</strong><time dateTime={blocker.created_at}>{date(blocker.created_at)}</time></div><p>{blocker.reason}</p>{blocker.resolution ? <p><strong>Resolution:</strong> {blocker.resolution}</p> : null}</li>)}</ol> : <p className="page-description activity-empty">No blockers recorded.</p>}
        {["todo", "in_progress", "blocked"].includes(task.status) ? <form action={changeBlocker} className="comment-form"><input type="hidden" name="taskId" value={id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={randomUUID()} /><input type="hidden" name="transition" value={task.status === "blocked" ? "unblock" : "block"} /><label htmlFor="blocker-note">{task.status === "blocked" ? "How was this resolved?" : "What is blocking this task?"}</label><textarea id="blocker-note" name="note" required maxLength={2000} rows={2} /><button className="button button-secondary" type="submit">{task.status === "blocked" ? "Resolve blocker" : "Mark blocked"}</button></form> : null}
      </>}
    </section>
    <section className="detail-panel comments-panel" aria-labelledby="assignment-heading"><h2 id="assignment-heading">Assignment</h2><p className="page-description">Assign this work to an active member. Restricted projects require the assignee to have access.</p>
      {feedback === "assigned" ? <div className="feedback success" role="status">Assignment updated.</div> : null}
      {feedback === "assign_invalid" || feedback === "assign_unavailable" ? <div className="feedback error" role="alert">Could not update the assignment. Check project access and try again.</div> : null}
      {task.status === "completed" ? <p className="form-hint">Reopen this task before changing its assignee.</p> : membersResult.error || !Array.isArray(membersResult.data) ? <p className="feedback error" role="alert">Member list is temporarily unavailable.</p> : <form action={reassignTask} className="comment-form"><input type="hidden" name="taskId" value={id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={randomUUID()} /><label htmlFor="task-assignee">Assignee</label><select className="date-input" id="task-assignee" name="assigneeId" defaultValue={currentAssignee || (task.assignee_slack_id ? "__unavailable__" : "")}><option value="">Unassigned</option>{task.assignee_slack_id && !currentAssignee ? <option value="__unavailable__" disabled>Current assignee is inactive</option> : null}{members.map(member => <option key={member.id} value={member.id}>{member.slack_user_id === ctx.slackUserId ? "You" : member.slack_user_id}</option>)}</select><button className="button button-secondary" type="submit">Update assignment</button></form>}
    </section>
    <section className="detail-panel comments-panel" aria-labelledby="context-heading"><h2 id="context-heading">Description and due date</h2><p className="page-description">Add the context your team needs to move this work forward.</p>
      {feedback === "updated" ? <div className="feedback success" role="status">Task details updated.</div> : null}
      {feedback === "context_invalid" || feedback === "context_unavailable" ? <div className="feedback error" role="alert">Could not save the task details. Check them and try again.</div> : null}
      <form action={updateContext} className="comment-form"><input type="hidden" name="taskId" value={id} /><input type="hidden" name="version" value={task.version} /><input type="hidden" name="operationKey" value={randomUUID()} />
        <label htmlFor="task-description">Description</label><textarea id="task-description" name="description" maxLength={20000} rows={4} defaultValue={task.description ?? ""} placeholder="Add the details that matter…" />
        <label htmlFor="due-on">Due date</label><input className="date-input" id="due-on" type="date" name="dueOn" defaultValue={task.due_on ?? ""} /><button className="button button-primary" type="submit">Save details</button></form>
    </section>
    <section className="detail-panel comments-panel" aria-labelledby="comments-heading"><h2 id="comments-heading">Comments</h2><p className="page-description">Keep context with the work.</p>
      {feedback === "commented" ? <div className="feedback success" role="status">Comment added.</div> : null}
      {feedback === "invalid" || feedback === "unavailable" ? <div className="feedback error" role="alert">Could not add your comment. Check it and try again.</div> : null}
      <form action={addComment} className="comment-form"><input type="hidden" name="taskId" value={id} /><input type="hidden" name="operationKey" value={randomUUID()} /><label htmlFor="comment-body">Add a comment</label><textarea id="comment-body" name="body" required maxLength={10000} rows={3} placeholder="Add context or an update…" /><button className="button button-primary" type="submit">Post comment</button></form>
      {commentsResult.error || !Array.isArray(commentsResult.data) ? <p className="feedback error" role="alert">Comments are temporarily unavailable.</p> : comments.length ? <ol className="comment-list">{comments.map(comment => <li key={comment.id}><div className="comment-meta"><strong>{comment.author_slack_id}</strong><time>{date(comment.created_at)}</time></div><p>{comment.body}</p></li>)}</ol> : <p className="page-description activity-empty">No comments yet.</p>}
      <p className="form-hint">Showing up to 100 comments · Asia/Kolkata</p>
    </section>
  </main></AppShell>;
}
