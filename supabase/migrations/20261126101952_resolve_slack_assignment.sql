-- Server-only lookup. Caller must verify the Slack HMAC and the installed app
-- before trusting team or user IDs; mutation RPC performs a second access check.
create function public.resolve_slack_assignment(p_team_id text, p_actor_slack_id text, p_assignee_slack_id text)
returns table (workspace_id uuid, actor_id uuid, assignee_id uuid, project_id uuid)
language sql stable security invoker set search_path = '' as $$
  select w.id, actor.id, assignee.id, p.id
  from public.workspaces w
  join public.workspace_members actor on actor.workspace_id=w.id and actor.slack_user_id=p_actor_slack_id and actor.active
  join public.workspace_members assignee on assignee.workspace_id=w.id and assignee.slack_user_id=p_assignee_slack_id and assignee.active
  join public.projects p on p.workspace_id=w.id and p.name='General' and p.archived_at is null and not p.restricted
  where w.slack_team_id=p_team_id
  limit 1
$$;
revoke all on function public.resolve_slack_assignment(text,text,text) from public, anon, authenticated;
grant execute on function public.resolve_slack_assignment(text,text,text) to service_role;
