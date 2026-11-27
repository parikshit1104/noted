-- Server-only read path: the server must obtain p_auth_user_id from verified
-- Supabase Auth and select p_slack_team_id from trusted server configuration.
create function public.list_my_tasks_with_due(p_auth_user_id uuid, p_slack_team_id text)
returns table (id uuid, title text, priority text, status text, project_name text, version bigint, created_at timestamptz, due_on date)
language sql stable security invoker
set search_path = ''
as $$
  select t.id, t.title, t.priority, t.status, p.name, t.version, t.created_at, t.due_on
  from public.workspaces w
  join public.workspace_members m on m.workspace_id = w.id and m.auth_user_id = p_auth_user_id and m.active
  join public.tasks t on t.workspace_id = m.workspace_id and t.assignee_id = m.id and t.archived_at is null
  join public.projects p on p.workspace_id = t.workspace_id and p.id = t.project_id and p.archived_at is null
  where w.slack_team_id = p_slack_team_id
    and (not p.restricted or exists (
      select 1 from public.project_members pm
      where pm.workspace_id = p.workspace_id and pm.project_id = p.id and pm.member_id = m.id
    ))
  order by t.created_at desc, t.id desc
  limit 50
$$;
revoke all on function public.list_my_tasks_with_due(uuid, text) from public, anon, authenticated;
grant execute on function public.list_my_tasks_with_due(uuid, text) to service_role;
