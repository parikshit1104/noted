import { createHash } from "node:crypto";
import type { createServiceClient } from "@/lib/supabase/service";
import type { TaskCommand } from "./task-command.mjs";

type Service = ReturnType<typeof createServiceClient>;
type Command = Exclude<TaskCommand, { type: "assign" }>;
const safe = (s: unknown) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
const help = `*Getting started*
• \`/task add Write release notes\` — add a task for yourself
• \`/task assign @person Write release notes\` — assign a task
• \`/task mine\` or \`/task team\` — find tasks and their IDs

*Work with a task*
• \`/task view ID\`, \`start ID\`, \`done ID\`, \`reopen ID\`
• \`/task comment ID message\`, \`block ID reason\`, \`unblock ID resolution\`
• \`/task edit ID title\`, \`priority ID high\`, \`due ID YYYY-MM-DD\`
• \`/task description ID text\`, \`reassign ID @person\`
• \`/task comments ID\`, \`activity ID\`, \`blockers ID\`

*More*
\`/task search words\`, \`completed\`, \`overdue\`, \`people\`, \`projects\`
Create in a project: \`/task create PROJECT_ID me|none|@person normal title\`. Priorities: low, normal, high, urgent. Use none to clear a due date, description or assignee. IDs from task lists can be used directly.`;
export async function runTaskCommand(service: Service, input: { team: string; actorSlackId: string; command: Command; key: string; signal: AbortSignal }): Promise<{ text: string; dispatch?: boolean }> {
  const { team, actorSlackId, command, key, signal } = input;
  if (command.type === "help") return { text: help };
  const lookup = await service.rpc("resolve_slack_assignment", { p_team_id: team, p_actor_slack_id: actorSlackId, p_assignee_slack_id: actorSlackId }).abortSignal(signal);
  if (lookup.error || !Array.isArray(lookup.data) || lookup.data.length !== 1) return { text: "Your workspace access could not be verified." };
  const row = lookup.data[0];
  if (typeof row.workspace_id !== "string" || typeof row.actor_id !== "string") throw new Error("Invalid member");
  const member = await service.from("workspace_members").select("auth_user_id").eq("workspace_id", row.workspace_id).eq("id", row.actor_id).eq("active", true).abortSignal(signal).maybeSingle();
  if (member.error) throw new Error("Member lookup failed");
  const authId = member.data?.auth_user_id;
  if (typeof authId !== "string") return { text: "Sign in to Noted first to connect your approved workspace account." };
  const base = { p_auth_user_id: authId, p_slack_team_id: team };
  if (["mine", "completed", "overdue", "team", "search", "people", "projects"].includes(command.type)) {
    const fn = command.type === "people" ? "list_workspace_members" : command.type === "projects" ? "list_accessible_projects" : command.type === "team" || command.type === "search" ? "list_workspace_tasks" : "list_my_tasks_with_due";
    const result = await service.rpc(fn, base).abortSignal(signal);
    if (result.error || !Array.isArray(result.data)) throw new Error("List failed");
    let items = result.data;
    if (command.type === "people") return { text: items.length ? `Active members (up to 100):\n${items.slice(0, 30).map(x => `• ${safe(x.slack_user_id)}`).join("\n")}` : "No active members found." };
    if (command.type === "projects") return { text: items.length ? `Accessible projects (up to 100):\n${items.slice(0, 30).map(x => `• ${safe(x.name)} · ${safe(x.open_count)} open · \`${safe(x.id)}\``).join("\n")}` : "No accessible projects found." };
    if (command.type === "completed") items = items.filter(x => x.status === "completed");
    if (command.type === "mine") items = items.filter(x => x.status !== "completed");
    if (command.type === "overdue") { const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()); items = items.filter(x => x.status !== "completed" && x.due_on && x.due_on < today); }
    if (command.type === "search") { const q = (command as { value: string }).value.toLocaleLowerCase(); items = items.filter(x => `${x.title} ${x.project_name}`.toLocaleLowerCase().includes(q)); }
    return { text: items.length ? `Tasks (up to 50; showing ${Math.min(items.length, 20)}):\n${items.slice(0, 20).map(x => `• ${safe(x.title)} · ${safe(x.status)} · \`${safe(x.id).slice(0, 8)}\``).join("\n")}` : "No matching tasks found." };
  }
  const operationHash = hash(["slack-command-v1", team, actorSlackId, command]);
  if (command.type === "create") {
    const projects = await service.rpc("list_accessible_projects", base).abortSignal(signal);
    if (projects.error || !Array.isArray(projects.data)) throw new Error("Projects read failed");
    if (!projects.data.some(x => x.id === command.projectId)) return { text: "Project not found or not accessible." };
    let assignee: string | null = null;
    if (command.assigneeSlackId) {
      const members = await service.rpc("list_workspace_members", base).abortSignal(signal);
      if (members.error || !Array.isArray(members.data)) throw new Error("Members read failed");
      const found = members.data.find(x => x.slack_user_id === command.assigneeSlackId);
      if (!found || typeof found.id !== "string") return { text: "Assignee not found or inactive." };
      assignee = found.id;
    }
    const result = await service.rpc("create_task_transaction", { p_workspace_id: row.workspace_id, p_project_id: command.projectId, p_actor_id: row.actor_id, p_assignee_id: assignee, p_title: command.title, p_priority: command.priority, p_source: "slack", p_operation_key: key, p_payload_hash: operationHash }).abortSignal(signal);
    if (result.error?.code === "42501") return { text: "The action is not permitted or the assignee lacks access." };
    if (result.error || !Array.isArray(result.data) || result.data.length !== 1 || typeof result.data[0]?.task_id !== "string") throw new Error("Create unavailable");
    return { text: `Task created in Noted. ID: \`${safe(result.data[0].task_id)}\``, dispatch: true };
  }
  if (!("taskId" in command)) return { text: help };
  let taskId = command.taskId;
  if (taskId.length === 8) {
    const found = await service.rpc("list_workspace_tasks", base).abortSignal(signal);
    if (found.error || !Array.isArray(found.data)) throw new Error("Task lookup failed");
    const matches = found.data.filter(x => typeof x.id === "string" && x.id.toLowerCase().startsWith(taskId));
    if (matches.length !== 1) return { text: matches.length ? "That short ID matches more than one task. Use its full ID from the website." : "Task not found in the recent team list. Use the full ID from the website." };
    taskId = matches[0].id;
  }
  const detail = await service.rpc("get_task_detail", { ...base, p_task_id: taskId }).abortSignal(signal);
  if (detail.error) throw new Error("Task read failed");
  if (!Array.isArray(detail.data) || detail.data.length !== 1) return { text: "Task not found or not accessible." };
  const task = detail.data[0];
  if (!Number.isSafeInteger(task.version) || typeof task.title !== "string") throw new Error("Invalid task");
  if (command.type === "view") return { text: `*${safe(task.title)}*\nID: \`${safe(task.id)}\`\nProject: ${safe(task.project_name)} · Status: ${safe(task.status)} · Priority: ${safe(task.priority)}\nAssignee: ${safe(task.assignee_slack_id || "Unassigned")} · Due: ${safe(task.due_on || "None")}\n${task.description ? `Description: ${safe(task.description).slice(0, 1500)}` : "No description."}` };
  if (command.type === "activity") return { text: Array.isArray(task.activity) && task.activity.length ? `Recent activity:\n${task.activity.slice(0, 20).map((x: { actor_slack_id: string; action: string; created_at: string }) => `• ${safe(x.actor_slack_id)} · ${safe(x.action)} · ${safe(x.created_at)}`).join("\n")}` : "No activity recorded." };
  if (command.type === "comments" || command.type === "blockers") {
    const result = await service.rpc(command.type === "comments" ? "list_task_comments" : "list_task_blockers", { ...base, p_task_id: taskId }).abortSignal(signal);
    if (result.error || !Array.isArray(result.data)) throw new Error("History read failed");
    return { text: result.data.length ? result.data.slice(0, 15).map(x => command.type === "comments" ? `• ${safe(x.author_slack_id)}: ${safe(x.body).slice(0, 500)}` : `• ${x.resolved_at ? "Resolved" : "Blocked"}: ${safe(x.reason).slice(0, 500)}${x.resolution ? ` · Resolution: ${safe(x.resolution).slice(0, 500)}` : ""}`).join("\n") : `No ${command.type} found.` };
  }
  const common = { p_workspace_id: row.workspace_id, p_actor_id: row.actor_id, p_task_id: taskId, p_source: "slack", p_operation_key: key };
  let fn: string, args: Record<string, unknown>, dispatch = false;
  if (command.type === "comment") { fn = "add_task_comment"; args = { ...common, p_body: command.value, p_payload_hash: operationHash }; }
  else if (command.type === "done") { fn = "complete_task_transaction"; args = { ...common, p_expected_version: task.version, p_payload_hash: operationHash }; }
  else if (command.type === "start" || command.type === "reopen") { fn = "transition_task_progress"; args = { ...common, p_expected_version: task.version, p_transition: command.type, p_payload_hash: operationHash }; }
  else if (command.type === "block" || command.type === "unblock") { fn = "change_task_blocker"; args = { ...common, p_expected_version: task.version, p_transition: command.type, p_note: command.value, p_payload_hash: operationHash }; }
  else if (command.type === "edit" || command.type === "priority") { const title = command.type === "edit" ? command.value : task.title, priority = command.type === "priority" ? command.value : task.priority; fn = "edit_task_details"; args = { ...common, p_expected_version: task.version, p_title: title, p_priority: priority, p_payload_hash: operationHash }; }
  else if (command.type === "due" || command.type === "description") { const description = command.type === "description" ? (command.value.toLowerCase() === "none" ? null : command.value) : task.description, due = command.type === "due" ? command.value || null : task.due_on; fn = "update_task_context"; args = { ...common, p_expected_version: task.version, p_description: description, p_due_on: due, p_payload_hash: operationHash }; }
  else if (command.type === "reassign") {
    let assignee: string | null = null;
    if (command.value) { const members = await service.rpc("list_workspace_members", base).abortSignal(signal); if (members.error || !Array.isArray(members.data)) throw new Error("Members read failed"); const found = members.data.find(x => x.slack_user_id === command.value); if (!found || typeof found.id !== "string") return { text: "Assignee not found or inactive." }; assignee = found.id; }
    fn = "reassign_task"; args = { ...common, p_expected_version: task.version, p_assignee_id: assignee, p_payload_hash: operationHash }; dispatch = true;
  } else return { text: help };
  const result = await service.rpc(fn, args).abortSignal(signal);
  if (result.error?.code === "P0410") return { text: "The task changed. Please view it and try again." };
  if (result.error?.code === "P0411") return { text: "That action is not available for the task's current status." };
  if (result.error?.code === "42501") return { text: "The action is not permitted or the assignee lacks access." };
  if (result.error || !Array.isArray(result.data) || result.data.length !== 1) throw new Error("Mutation unavailable");
  return { text: command.type === "comment" ? "Comment added in Noted." : "Task updated in Noted.", dispatch };
}
