-- Phase 0 test function; requires trusted server identity and access control review.
-- Trusted-server-only RPC. Before enabling, verify the calling server derives
-- actor and workspace from a verified identity; never pass request-supplied IDs.
-- Review concurrency, access and failure tests against a disposable database.
create function public.create_task_transaction(
  p_workspace_id uuid,
  p_project_id uuid,
  p_actor_id uuid,
  p_assignee_id uuid,
  p_title text,
  p_priority text,
  p_source text,
  p_operation_key text,
  p_payload_hash text
) returns table (task_id uuid, replayed boolean)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_restricted boolean;
  v_inserted integer;
  v_existing_hash text;
  v_task_id uuid;
begin
  if p_workspace_id is null or p_project_id is null or p_actor_id is null
     or p_title is null or char_length(btrim(p_title)) not between 1 and 200
     or p_title ~ '[[:cntrl:]]' or p_priority is null
     or p_priority not in ('urgent', 'high', 'normal', 'low')
     or p_source is null or p_source not in ('slack', 'web')
     or p_operation_key is null or char_length(p_operation_key) not between 1 and 200
     or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid request' using errcode = '22023';
  end if;

  -- Shared locks make concurrent deactivation, project restriction or membership
  -- removal wait until this transaction ends; authorization is rechecked on replay.
  perform 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id and m.id = p_actor_id and m.active
    for share;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  select p.restricted into v_restricted from public.projects p
    where p.workspace_id = p_workspace_id and p.id = p_project_id and p.archived_at is null
    for share;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_restricted then
    perform 1 from public.project_members pm
      where pm.workspace_id = p_workspace_id and pm.project_id = p_project_id and pm.member_id = p_actor_id
      for share;
    if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  end if;
  if p_assignee_id is not null then
    perform 1 from public.workspace_members m
      where m.workspace_id = p_workspace_id and m.id = p_assignee_id and m.active
      for share;
    if not found then raise exception 'forbidden' using errcode = '42501'; end if;
    if v_restricted then
      perform 1 from public.project_members pm
        where pm.workspace_id = p_workspace_id and pm.project_id = p_project_id and pm.member_id = p_assignee_id
        for share;
      if not found then raise exception 'forbidden' using errcode = '42501'; end if;
    end if;
  end if;

  insert into public.task_operations (workspace_id, actor_id, source, operation_key, payload_hash)
    values (p_workspace_id, p_actor_id, p_source, p_operation_key, p_payload_hash)
    on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    select op.payload_hash, op.task_id into v_existing_hash, v_task_id
      from public.task_operations op
      where op.workspace_id = p_workspace_id and op.actor_id = p_actor_id
        and op.source = p_source and op.operation_key = p_operation_key;
    if v_existing_hash is distinct from p_payload_hash then
      raise exception 'idempotency conflict' using errcode = 'P0409';
    end if;
    if v_task_id is null then raise exception 'incomplete operation' using errcode = '55000'; end if;
    return query select v_task_id, true;
    return;
  end if;

  insert into public.tasks (workspace_id, project_id, creator_id, assignee_id, title, priority)
    values (p_workspace_id, p_project_id, p_actor_id, p_assignee_id, btrim(p_title), p_priority)
    returning id into v_task_id;
  insert into public.task_activity (workspace_id, task_id, actor_id, source, action, changes)
    values (p_workspace_id, v_task_id, p_actor_id, p_source, 'created',
      jsonb_build_object('title', btrim(p_title), 'priority', p_priority,
                         'project_id', p_project_id, 'assignee_id', p_assignee_id));
  if p_assignee_id is not null then
    insert into public.task_outbox (workspace_id, task_id, recipient_id, event_type)
      values (p_workspace_id, v_task_id, p_assignee_id, 'assignment');
  end if;
  update public.task_operations op set task_id = v_task_id
    where op.workspace_id = p_workspace_id and op.actor_id = p_actor_id
      and op.source = p_source and op.operation_key = p_operation_key;
  return query select v_task_id, false;
end;
$$;

revoke all on function public.create_task_transaction(uuid, uuid, uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.create_task_transaction(uuid, uuid, uuid, uuid, text, text, text, text, text) to service_role;
