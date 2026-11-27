import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/app/my-tasks/actions", () => ({ completeTask: vi.fn(), editTask: vi.fn(), transitionTask: vi.fn() }));
import { TaskList, type Task } from "../../src/app/my-tasks/task-list";
import { TeamTaskList, type TeamTask } from "../../src/app/team/team-task-list";

const statuses = ["todo", "in_progress", "blocked", "in_review", "completed"];
const tasks: Task[] = statuses.map((status, index) => ({ id: `task-${index}`, title: `Task ${status}`, status, priority: "normal", project_name: "General", version: 1, created_at: "2026-01-01", due_on: null }));
const keys = Object.fromEntries(tasks.map(task => [task.id, { complete: "a", edit: "b", transition: "c" }]));
describe("task layouts", () => {
  it("shows every supported status and retains task actions", () => {
    const html = renderToStaticMarkup(createElement(TaskList, { tasks, today: "2026-01-01", operationKeys: keys }));
    for (const status of statuses) expect(html).toContain(`Task ${status}`);
    expect(html).toContain("Start");
    expect(html).toContain("Complete");
    expect(html).toContain("Reopen");
    expect(html).toContain("Save changes");
  });
  it("keeps blocked and in-review tasks on the team board", () => {
    const team: TeamTask[] = tasks.map(task => ({ ...task, assignee_slack_id: "U123", creator_slack_id: "U123" }));
    const html = renderToStaticMarkup(createElement(TeamTaskList, { tasks: team, currentSlackId: "U123" }));
    for (const status of statuses) expect(html).toContain(`Task ${status}`);
    expect(html).toContain("Blocked");
    expect(html).toContain("In review");
  });
});
