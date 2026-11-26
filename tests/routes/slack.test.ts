import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, client, after } = vi.hoisted(() => ({ rpc: vi.fn(), client: vi.fn(), after: vi.fn() }));
vi.mock("next/server", () => ({ after }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: client }));
vi.mock("@/modules/slack/dispatch", () => ({ dispatchNotifications: vi.fn() }));
import { POST as command } from "../../src/app/api/slack/commands/route";
import { POST as interaction } from "../../src/app/api/slack/interactions/route";

const secret = "test-only-signing-secret";
function request(body: string, valid = true) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${body}`).digest("hex")}`;
  return new Request("http://localhost/api/slack", { method: "POST", body, headers: { "x-slack-request-timestamp": timestamp, "x-slack-signature": valid ? signature : "v0=bad" } });
}
const form = (team = "T123") => new URLSearchParams({ team_id: team, user_id: "U123", api_app_id: "A123", command: "/task", text: "assign <@U456> Test task", trigger_id: "123.456.abc" }).toString();
const workspace = "11111111-1111-4111-8111-111111111111", task = "22222222-2222-4222-8222-222222222222";
const action = () => new URLSearchParams({ payload: JSON.stringify({ type: "block_actions", team: { id: "T123" }, user: { id: "U123" }, api_app_id: "A123", actions: [{ action_id: "complete_task", action_ts: "123.456", value: JSON.stringify({ workspace, task, version: 1 }) }] }) }).toString();

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(process.env, { SLACK_SIGNING_SECRET: secret, SLACK_COMMANDS_ENABLED: "true", SLACK_INTERACTIONS_ENABLED: "true", SLACK_WORKSPACE_ID: "T123", SLACK_APP_ID: "A123" });
  delete process.env.SLACK_DISPATCH_ENABLED;
  client.mockReturnValue({ rpc });
});

describe("actual Slack route handlers", () => {
  it("rejects a bad signature without touching the database", async () => {
    expect((await command(request(form(), false))).status).toBe(401);
    expect(client).not.toHaveBeenCalled();
  });
  it("rejects a different workspace without touching the database", async () => {
    const response = await command(request(form("T999")));
    expect((await response.json()).text).toContain("not authorized");
    expect(client).not.toHaveBeenCalled();
  });
  it("uses resolved membership and a stable operation key for command retries", async () => {
    rpc.mockImplementation((name: string) => ({ abortSignal: async () => name === "resolve_slack_assignment" ? { data: [{ workspace_id: workspace, actor_id: "actor", assignee_id: "assignee", project_id: "project" }], error: null } : { data: [{ task_id: task }], error: null } }));
    expect((await command(request(form()))).status).toBe(200);
    expect((await command(request(form()))).status).toBe(200);
    const calls = rpc.mock.calls.filter(([name]) => name === "create_task_transaction");
    expect(calls).toHaveLength(2);
    expect(calls[0][1].p_operation_key).toBe(calls[1][1].p_operation_key);
    expect(calls[0][1].p_actor_id).toBe("actor");
  });
  it("schedules notification delivery after a successful command when enabled", async () => {
    process.env.SLACK_DISPATCH_ENABLED = "true";
    rpc.mockImplementation((name: string) => ({ abortSignal: async () => name === "resolve_slack_assignment" ? { data: [{ workspace_id: workspace, actor_id: "actor", assignee_id: "assignee", project_id: "project" }], error: null } : { data: [{ task_id: task }], error: null } }));
    expect((await command(request(form()))).status).toBe(200);
    expect(after).toHaveBeenCalledOnce();
  });
  it("does not complete a task when membership resolution fails", async () => {
    rpc.mockReturnValue({ abortSignal: async () => ({ data: [], error: null }) });
    const response = await interaction(request(action()));
    expect((await response.json()).text).toContain("could not be verified");
    expect(rpc).toHaveBeenCalledTimes(1);
  });
  it("submits a verified completion with the card version", async () => {
    rpc.mockImplementation((name: string) => ({ abortSignal: async () => name === "resolve_slack_assignment" ? { data: [{ workspace_id: workspace, actor_id: "actor" }], error: null } : { data: [{ task_id: task }], error: null } }));
    expect((await interaction(request(action()))).status).toBe(200);
    expect(rpc.mock.calls[1][1]).toMatchObject({ p_actor_id: "actor", p_task_id: task, p_expected_version: 1 });
  });
});
