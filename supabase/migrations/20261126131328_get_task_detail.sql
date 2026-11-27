-- Single authorized task read and a bounded audit history.
create function public.get_task_detail(p_auth_user_id uuid, p_slack_team_id text, p_task_id uuid)
returns table (id uuid, title text, priority text, status text, project_name text,
               assignee_slack_id text, creator_slack_id text, created_at timestamptz, activity jsonb)
language sql stable security invoker set search_path = '' as $$
  select t.id, t.title, t.priority, t.status, p.name, assignee.slack_user_id, creator.slack_user_id,
         t.created_at, coalesce(history.items, '[]'::jsonb)
  from public.workspaces w
  join public.workspace_members actor on actor.workspace_id = w.id and actor.auth_user_id = p_auth_user_id and actor.active
  join public.tasks t on t.workspace_id = w.id and t.id = p_task_id and t.archived_at is null
  join public.projects p on p.workspace_id = t.workspace_id and p.id = t.project_id and p.archived_at is null
  join public.workspace_members creator on creator.workspace_id = t.workspace_id and creator.id = t.creator_id
  left join public.workspace_members assignee on assignee.workspace_id = t.workspace_id and assignee.id = t.assignee_id
  left join lateral (
    select jsonb_agg(jsonb_build_object('action', a.action, 'source', a.source, 'created_at', a.created_at, 'actor_slack_id', who.slack_user_id) order by a.created_at desc, a.id desc) as items
    from (select * from public.task_activity ta where ta.workspace_id = t.workspace_id and ta.task_id = t.id order by ta.created_at desc, ta.id desc limit 100) a
    join public.workspace_members who on who.workspace_id = a.workspace_id and who.id = a.actor_id
  ) history on true
  where w.slack_team_id = p_slack_team_id
    and (not p.restricted or exists (select 1 from public.project_members pm
      where pm.workspace_id = p.workspace_id and pm.project_id = p.id and pm.member_id = actor.id))
$$;
revoke all on function public.get_task_detail(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.get_task_detail(uuid, text, uuid) to service_role;
