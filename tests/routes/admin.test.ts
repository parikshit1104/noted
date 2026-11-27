import { beforeEach, describe, expect, it, vi } from "vitest";
const { context, rpc } = vi.hoisted(() => ({ context: vi.fn(), rpc: vi.fn() }));
vi.mock("@/modules/auth/member-context", () => ({ memberContext: context }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`redirect:${path}`); } }));
import { approveMember } from "../../src/app/people/actions";
import { createProject } from "../../src/app/projects/actions";

beforeEach(() => { vi.resetAllMocks(); delete process.env.MEMBER_PROVISIONING_ENABLED; delete process.env.PROJECT_ADMIN_ENABLED; context.mockResolvedValue({ kind: "ok", role: "member", workspaceId: "workspace", memberId: "member", service: { rpc } }); });
describe("access-management draft guards", () => {
  it("does not approve members when the feature is disabled", async () => {
    const form = new FormData(); form.set("slackId", "U12345");
    await expect(approveMember(form)).rejects.toThrow("redirect:/people?status=unavailable");
    expect(context).not.toHaveBeenCalled(); expect(rpc).not.toHaveBeenCalled();
  });
  it("does not allow a non-admin to approve a member", async () => {
    process.env.MEMBER_PROVISIONING_ENABLED = "true";
    const form = new FormData(); form.set("slackId", "U12345");
    await expect(approveMember(form)).rejects.toThrow("redirect:/people?status=unavailable");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("does not create projects when disabled or for a non-admin", async () => {
    const form = new FormData(); form.set("name", "Test"); form.set("visibility", "restricted");
    await expect(createProject(form)).rejects.toThrow("redirect:/projects?status=unavailable");
    process.env.PROJECT_ADMIN_ENABLED = "true";
    await expect(createProject(form)).rejects.toThrow("redirect:/projects?status=unavailable");
    expect(rpc).not.toHaveBeenCalled();
  });
});
