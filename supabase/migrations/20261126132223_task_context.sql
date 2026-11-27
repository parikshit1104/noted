alter table public.tasks add column description text check (description is null or char_length(description) <= 20000);
alter table public.tasks add column due_on date;

create function public.update_task_context(
  p_workspace_id uuid, p_actor_id uuid, p_task_id uuid, p_expected_version bigint,
  p_description text, p_due_on date, p_source text, p_operation_key text, p_payload_hash text
) returns table (task_id uuid, new_version bigint, replayed boolean)
language plpgsql security invoker set search_path = '' as $$
declare v_project_id uuid; v_restricted boolean; v_archived_at timestamptz; v_version bigint;
  v_description text; v_due date; v_inserted integer; v_hash text; v_task uuid;
begin
 if p_workspace_id is null or p_actor_id is null or p_task_id is null or p_expected_version is null or p_expected_version < 1
    or (p_description is not null and char_length(p_description) > 20000)
    or p_source is null or p_source not in ('web','slack') or p_operation_key is null or char_length(p_operation_key) not between 1 and 200
    or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid request' using errcode='22023'; end if;
 perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_actor_id and m.active for share;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 select t.project_id, p.restricted, t.archived_at, t.version, t.description, t.due_on
   into v_project_id, v_restricted, v_archived_at, v_version, v_description, v_due
   from public.tasks t join public.projects p on p.workspace_id=t.workspace_id and p.id=t.project_id
   where t.workspace_id=p_workspace_id and t.id=p_task_id and p.archived_at is null for update of t for share of p;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 if v_restricted then
   perform 1 from public.project_members pm where pm.workspace_id=p_workspace_id and pm.project_id=v_project_id and pm.member_id=p_actor_id for share;
   if not found then raise exception 'forbidden' using errcode='42501'; end if;
 end if;
 if v_archived_at is not null then raise exception 'task unavailable' using errcode='P0411'; end if;
 insert into public.task_operations (workspace_id, actor_id, source, operation_key, payload_hash)
   values (p_workspace_id, p_actor_id, p_source, p_operation_key, p_payload_hash) on conflict do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted = 0 then
   select op.payload_hash, op.task_id into v_hash, v_task from public.task_operations op where op.workspace_id=p_workspace_id and op.actor_id=p_actor_id and op.source=p_source and op.operation_key=p_operation_key;
   if v_hash is distinct from p_payload_hash or v_task is distinct from p_task_id then raise exception 'idempotency conflict' using errcode='P0409'; end if;
   return query select p_task_id, v_version, true; return;
 end if;
 if v_version <> p_expected_version then raise exception 'version conflict' using errcode='P0410'; end if;
 if v_description is distinct from p_description or v_due is distinct from p_due_on then
   update public.tasks t set description=p_description, due_on=p_due_on, version=t.version+1
     where t.workspace_id=p_workspace_id and t.id=p_task_id returning t.version into v_version;
   insert into public.task_activity (workspace_id, task_id, actor_id, source, action, changes)
     values (p_workspace_id, p_task_id, p_actor_id, p_source, 'context_updated',
       jsonb_build_object('description_changed', v_description is distinct from p_description, 'due_on', jsonb_build_object('from',v_due,'to',p_due_on), 'version',v_version));
 end if;
 update public.task_operations op set task_id=p_task_id where op.workspace_id=p_workspace_id and op.actor_id=p_actor_id and op.source=p_source and op.operation_key=p_operation_key;
 return query select p_task_id, v_version, false;
end;
$$;
revoke all on function public.update_task_context(uuid,uuid,uuid,bigint,text,date,text,text,text) from public, anon, authenticated;
grant execute on function public.update_task_context(uuid,uuid,uuid,bigint,text,date,text,text,text) to service_role;

-- Extend the previously service-only authorized read with context fields.
drop function public.get_task_detail(uuid,text,uuid);
-- Single authorized task read and a bounded audit history.
create function public.get_task_detail(p_auth_user_id uuid, p_slack_team_id text, p_task_id uuid)
returns table (id uuid, title text, priority text, status text, project_name text,
               assignee_slack_id text, creator_slack_id text, created_at timestamptz, activity jsonb, description text, due_on date, version bigint)
language sql stable security invoker set search_path = '' as $$
  select t.id, t.title, t.priority, t.status, p.name, assignee.slack_user_id, creator.slack_user_id,
         t.created_at, coalesce(history.items, '[]'::jsonb), t.description, t.due_on, t.version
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
