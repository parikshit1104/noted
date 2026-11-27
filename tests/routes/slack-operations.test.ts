import { describe, expect, it } from "vitest";
import { runTaskCommand } from "../../src/modules/slack/task-operations";

const id = "11111111-1111-4111-8111-111111111111";
const project = "22222222-2222-4222-8222-222222222222";
function service(version = 1, accessible = true) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const client = {
    from() { const q = { select() { return q; }, eq() { return q; }, abortSignal() { return q; }, async maybeSingle() { return { data: { auth_user_id: "auth" }, error: null }; } }; return q; },
    rpc(name: string, args: Record<string, unknown>) {
      calls.push({ name, args });
      const data: Record<string, unknown[]> = {
        resolve_slack_assignment: [{ workspace_id: "workspace", actor_id: "actor" }],
        get_task_detail: accessible ? [{ id, title: "Example", priority: "normal", status: "todo", project_name: "General", activity: [{ actor_slack_id: "U123", action: "created", created_at: "today" }], version, description: null, due_on: null }] : [],
        list_my_tasks_with_due: [{ id, title: "Example", status: "todo", project_name: "General", due_on: "2020-01-01" }],
        list_workspace_tasks: [{ id, title: "Example", status: "todo", project_name: "General" }],
        list_task_comments: [{ body: "A note", author_slack_id: "U123" }],
        list_task_blockers: [{ reason: "Waiting", resolved_at: null }],
        list_accessible_projects: [{ id: project, name: "General", open_count: 1 }],
        list_workspace_members: [{ id: "actor", slack_user_id: "U123" }],
        update_task_context: [{ task_id: id }],
        complete_task_transaction: [{ task_id: id }],
        transition_task_progress: [{ task_id: id }],
        edit_task_details: [{ task_id: id }],
        add_task_comment: [{ comment_id: id }],
        change_task_blocker: [{ task_id: id }],
        reassign_task: [{ task_id: id }],
        create_task_transaction: [{ task_id: id }],
      };
      return { async abortSignal() { return { data: data[name] ?? [], error: null }; } };
    },
  };
  return { client: client as never, calls };
}
const base = { team: "T123", actorSlackId: "U123", key: "invocation", signal: new AbortController().signal };
describe("Slack task operations", () => {
  it("checks access before changing a task", async () => {
    const s = service(1, false);
    const result = await runTaskCommand(s.client, { ...base, command: { type: "due", taskId: id, value: "2026-12-01" } });
    expect(result.text).toMatch(/not found or not accessible/);
    expect(s.calls.some(call => call.name === "update_task_context")).toBe(false);
  });
  it("keeps the same operation hash when an exact delivery is retried after a version change", async () => {
    const first = service(1), retry = service(2);
    const command = { type: "due" as const, taskId: id, value: "2026-12-01" };
    await runTaskCommand(first.client, { ...base, command });
    await runTaskCommand(retry.client, { ...base, command });
    expect(first.calls.find(x => x.name === "update_task_context")?.args.p_payload_hash).toBe(retry.calls.find(x => x.name === "update_task_context")?.args.p_payload_hash);
  });
  it("creates an unassigned task in an accessible project with the requested priority", async () => {
    const s = service();
    const result = await runTaskCommand(s.client, { ...base, command: { type: "create", projectId: project, assigneeSlackId: "", priority: "high", title: "Prepare review" } });
    expect(result.text).toContain(id);
    expect(s.calls.find(x => x.name === "create_task_transaction")?.args).toMatchObject({ p_project_id: project, p_assignee_id: null, p_priority: "high", p_title: "Prepare review" });
  });
  it.each([
    [{ type: "done", taskId: id }, "complete_task_transaction"],
    [{ type: "start", taskId: id }, "transition_task_progress"],
    [{ type: "reopen", taskId: id }, "transition_task_progress"],
    [{ type: "edit", taskId: id, value: "New title" }, "edit_task_details"],
    [{ type: "priority", taskId: id, value: "high" }, "edit_task_details"],
    [{ type: "due", taskId: id, value: "2026-12-01" }, "update_task_context"],
    [{ type: "description", taskId: id, value: "Details" }, "update_task_context"],
    [{ type: "comment", taskId: id, value: "Update" }, "add_task_comment"],
    [{ type: "block", taskId: id, value: "Waiting" }, "change_task_blocker"],
    [{ type: "unblock", taskId: id, value: "Resolved" }, "change_task_blocker"],
    [{ type: "reassign", taskId: id, value: "U123" }, "reassign_task"],
  ] as const)("runs %s through the authorized task RPC", async (command, expectedRpc) => {
    const s = service();
    const result = await runTaskCommand(s.client, { ...base, command });
    expect(result.text).toMatch(/updated|added/);
    expect(s.calls.map(call => call.name)).toContain(expectedRpc);
  });

  it.each([
    [{ type: "mine" }, "Example"], [{ type: "team" }, "Example"],
    [{ type: "overdue" }, "Example"], [{ type: "search", value: "example" }, "Example"],
    [{ type: "people" }, "U123"], [{ type: "projects" }, "General"],
    [{ type: "view", taskId: id }, "Example"], [{ type: "activity", taskId: id }, "created"],
    [{ type: "comments", taskId: id }, "A note"], [{ type: "blockers", taskId: id }, "Waiting"],
  ] as const)("returns results for %s", async (command, expected) => {
    const s = service();
    expect((await runTaskCommand(s.client, { ...base, command })).text).toContain(expected);
  });
  it("refuses an unapproved assignee", async () => {
    const s = service();
    const result = await runTaskCommand(s.client, { ...base, command: { type: "reassign", taskId: id, value: "U999" } });
    expect(result.text).toMatch(/not found or inactive/);
    expect(s.calls.some(call => call.name === "reassign_task")).toBe(false);
  });

  it("resolves a short task ID only within accessible recent tasks", async () => {
    const s = service();
    const result = await runTaskCommand(s.client, { ...base, command: { type: "done", taskId: "11111111" } });
    expect(result.text).toMatch(/updated/);
    expect(s.calls.find(call => call.name === "complete_task_transaction")?.args.p_task_id).toBe(id);
  });
  it("refuses a short ID that is absent from the accessible task list", async () => {
    const s = service();
    const result = await runTaskCommand(s.client, { ...base, command: { type: "done", taskId: "aaaaaaaa" } });
    expect(result.text).toMatch(/not found/);
    expect(s.calls.some(call => call.name === "complete_task_transaction")).toBe(false);
  });

});
