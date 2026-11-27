-- Server-only directory; caller supplies a verified auth identity and trusted team.
create function public.list_workspace_members(p_auth_user_id uuid, p_slack_team_id text)
returns table (id uuid, slack_user_id text)
language sql stable security invoker set search_path = '' as $$
  select member.id, member.slack_user_id
  from public.workspaces w
  join public.workspace_members actor on actor.workspace_id = w.id and actor.auth_user_id = p_auth_user_id and actor.active
  join public.workspace_members member on member.workspace_id = w.id and member.active
  where w.slack_team_id = p_slack_team_id
  order by member.slack_user_id, member.id limit 100
$$;
revoke all on function public.list_workspace_members(uuid, text) from public, anon, authenticated;
grant execute on function public.list_workspace_members(uuid, text) to service_role;
