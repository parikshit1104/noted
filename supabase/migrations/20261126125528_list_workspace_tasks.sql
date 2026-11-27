-- Read-only team view for verified active workspace members. The caller must
-- derive the user and team from a verified session and trusted configuration.
create function public.list_workspace_tasks(p_auth_user_id uuid, p_slack_team_id text)
returns table (id uuid, title text, priority text, status text, project_name text,
               assignee_slack_id text, creator_slack_id text, created_at timestamptz)
language sql stable security invoker
set search_path = ''
as $$
  select t.id, t.title, t.priority, t.status, p.name, assignee.slack_user_id,
         creator.slack_user_id, t.created_at
  from public.workspaces w
  join public.workspace_members actor on actor.workspace_id = w.id
    and actor.auth_user_id = p_auth_user_id and actor.active
  join public.tasks t on t.workspace_id = w.id and t.archived_at is null
  join public.projects p on p.workspace_id = t.workspace_id and p.id = t.project_id
    and p.archived_at is null
  join public.workspace_members creator on creator.workspace_id = t.workspace_id and creator.id = t.creator_id
  left join public.workspace_members assignee on assignee.workspace_id = t.workspace_id and assignee.id = t.assignee_id
  where w.slack_team_id = p_slack_team_id
    and (not p.restricted or exists (
      select 1 from public.project_members pm
      where pm.workspace_id = p.workspace_id and pm.project_id = p.id and pm.member_id = actor.id
    ))
  order by t.created_at desc, t.id desc
  limit 50
$$;
revoke all on function public.list_workspace_tasks(uuid, text) from public, anon, authenticated;
grant execute on function public.list_workspace_tasks(uuid, text) to service_role;
