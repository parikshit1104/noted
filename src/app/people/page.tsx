import Link from "next/link";
import { redirect } from "next/navigation";
import { memberContext } from "@/modules/auth/member-context";
import { AppShell } from "@/components/app-shell";
import { approveMember } from "./actions";

export const dynamic = "force-dynamic";
export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const ctx = await memberContext();
  if (ctx.kind === "unauthenticated") redirect("/login");
  if (ctx.kind === "forbidden") redirect("/login?status=awaiting_access");
  if (ctx.kind !== "ok") return <main className="message-page"><div className="message-panel"><h1>People are temporarily unavailable</h1><Link href="/my-tasks">Back to my tasks</Link></div></main>;
  const { data, error } = await ctx.service.rpc("list_workspace_members", { p_auth_user_id: ctx.userId, p_slack_team_id: ctx.teamId });
  const { status } = await searchParams;
  const members = (Array.isArray(data) ? data : []) as { id: string; slack_user_id: string }[];
  return <AppShell section="people" title="People"><main className="task-content"><div className="page-heading"><p className="eyebrow">YOUR WORKSPACE</p><h1>People</h1><p className="page-description">Active members who can be assigned work.</p></div>
    {ctx.role === "admin" && process.env.MEMBER_PROVISIONING_ENABLED === "true" ? <section className="new-task-section" aria-labelledby="approve-heading"><h2 id="approve-heading">Approve a workspace member</h2><p>Enter their Slack member ID. Only a matching identity from this workspace can sign in. Existing inactive members are not reactivated.</p>
      {status === "approved" ? <div className="feedback success" role="status">Member approved. They can sign in with Slack.</div> : null}{status === "exists" ? <div className="feedback" role="status">This member already exists; their access was not changed.</div> : null}{status === "invalid" || status === "unavailable" ? <div className="feedback error" role="alert">Could not approve this member. Check the Slack ID and try again.</div> : null}
      <form action={approveMember} className="new-task-form"><label className="sr-only" htmlFor="slack-id">Slack member ID</label><input id="slack-id" name="slackId" required pattern="[UW][A-Z0-9]{2,30}" placeholder="Slack member ID, for example U123ABC" /><button className="button button-primary" type="submit">Approve member</button></form></section> : null}
    <section className="task-section" aria-labelledby="people-heading"><div className="section-heading"><div><h2 id="people-heading">Workspace members</h2><p>Members are currently identified by their Slack IDs.</p></div><span className="list-caption">Showing up to 100</span></div>
      {error || !Array.isArray(data) ? <div className="feedback error" role="alert">The member list is unavailable. Please try again.</div> : members.length === 0 ? <div className="empty-state"><h3>No active members</h3></div> : <ul className="task-list">{members.map(member => <li className="task-row" key={member.id}><span className="member-avatar" aria-hidden="true">{member.slack_user_id.slice(0, 1)}</span><div className="task-details"><strong>{member.slack_user_id}</strong><div className="task-meta">{member.id === ctx.memberId ? "You" : "Workspace member"}</div></div><span className="member-active">Active</span></li>)}</ul>}
    </section></main></AppShell>;
}
