create function public.list_accessible_projects(p_auth_user_id uuid, p_slack_team_id text)
returns table (id uuid, name text, restricted boolean, task_count bigint, open_count bigint)
language sql stable security invoker set search_path = '' as $$
 select p.id, p.name, p.restricted, count(t.id), count(t.id) filter (where t.status <> 'completed')
 from public.workspaces w
 join public.workspace_members actor on actor.workspace_id = w.id and actor.auth_user_id = p_auth_user_id and actor.active
 join public.projects p on p.workspace_id = w.id and p.archived_at is null
 left join public.tasks t on t.workspace_id = p.workspace_id and t.project_id = p.id and t.archived_at is null
 where w.slack_team_id = p_slack_team_id
   and (not p.restricted or exists (select 1 from public.project_members pm where pm.workspace_id = p.workspace_id and pm.project_id = p.id and pm.member_id = actor.id))
 group by p.id, p.name, p.restricted order by p.name, p.id limit 100
$$;
revoke all on function public.list_accessible_projects(uuid,text) from public, anon, authenticated;
grant execute on function public.list_accessible_projects(uuid,text) to service_role;
