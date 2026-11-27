create function public.reassign_task(p_workspace_id uuid, p_actor_id uuid, p_task_id uuid, p_expected_version bigint,
  p_assignee_id uuid, p_source text, p_operation_key text, p_payload_hash text)
returns table (task_id uuid, new_version bigint, replayed boolean)
language plpgsql security invoker set search_path = '' as $$
declare v_project_id uuid; v_restricted boolean; v_archived_at timestamptz; v_version bigint; v_status text;
  v_assignee uuid; v_inserted integer; v_hash text; v_task uuid;
begin
 if p_workspace_id is null or p_actor_id is null or p_task_id is null or p_expected_version is null or p_expected_version < 1
    or p_source is null or p_source not in ('web','slack') or p_operation_key is null or char_length(p_operation_key) not between 1 and 200
    or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid request' using errcode='22023'; end if;
 perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_actor_id and m.active for share;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 select t.project_id, p.restricted, t.archived_at, t.version, t.status, t.assignee_id into v_project_id, v_restricted, v_archived_at, v_version, v_status, v_assignee
   from public.tasks t join public.projects p on p.workspace_id=t.workspace_id and p.id=t.project_id
   where t.workspace_id=p_workspace_id and t.id=p_task_id and p.archived_at is null for update of t for share of p;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 if v_restricted then
   perform 1 from public.project_members pm where pm.workspace_id=p_workspace_id and pm.project_id=v_project_id and pm.member_id=p_actor_id for share;
   if not found then raise exception 'forbidden' using errcode='42501'; end if;
 end if;
 if v_archived_at is not null then raise exception 'task unavailable' using errcode='P0411'; end if;
 if p_assignee_id is not null then
   perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_assignee_id and m.active for share;
   if not found then raise exception 'invalid assignee' using errcode='42501'; end if;
   if v_restricted then
     perform 1 from public.project_members pm where pm.workspace_id=p_workspace_id and pm.project_id=v_project_id and pm.member_id=p_assignee_id for share;
     if not found then raise exception 'invalid assignee' using errcode='42501'; end if;
   end if;
 end if;
 insert into public.task_operations (workspace_id, actor_id, source, operation_key, payload_hash)
   values (p_workspace_id, p_actor_id, p_source, p_operation_key, p_payload_hash) on conflict do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted = 0 then
   select op.payload_hash, op.task_id into v_hash, v_task from public.task_operations op where op.workspace_id=p_workspace_id and op.actor_id=p_actor_id and op.source=p_source and op.operation_key=p_operation_key;
   if v_hash is distinct from p_payload_hash or v_task is distinct from p_task_id then raise exception 'idempotency conflict' using errcode='P0409'; end if;
   return query select p_task_id, v_version, true; return;
 end if;
 if v_version <> p_expected_version then raise exception 'version conflict' using errcode='P0410'; end if;
 if v_status = 'completed' then raise exception 'reopen before reassigning' using errcode='P0411'; end if;
 if v_assignee is distinct from p_assignee_id then
   update public.tasks t set assignee_id=p_assignee_id, acknowledged_at=null, version=t.version+1
     where t.workspace_id=p_workspace_id and t.id=p_task_id returning t.version into v_version;
   insert into public.task_activity (workspace_id, task_id, actor_id, source, action, changes)
     values (p_workspace_id, p_task_id, p_actor_id, p_source, 'reassigned', jsonb_build_object('assignee',jsonb_build_object('from',v_assignee,'to',p_assignee_id),'version',v_version));
   if p_assignee_id is not null then
     insert into public.task_outbox (workspace_id, task_id, recipient_id, event_type) values (p_workspace_id, p_task_id, p_assignee_id, 'assignment');
   end if;
 end if;
 update public.task_operations op set task_id=p_task_id where op.workspace_id=p_workspace_id and op.actor_id=p_actor_id and op.source=p_source and op.operation_key=p_operation_key;
 return query select p_task_id, v_version, false;
end;
$$;
revoke all on function public.reassign_task(uuid,uuid,uuid,bigint,uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.reassign_task(uuid,uuid,uuid,bigint,uuid,text,text,text) to service_role;
