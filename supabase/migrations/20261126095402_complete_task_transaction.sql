-- Server-only. The caller must derive actor from a verified session or verified
-- Slack identity; membership and project access are rechecked in this transaction.
create function public.complete_task_transaction(
  p_workspace_id uuid, p_actor_id uuid, p_task_id uuid, p_expected_version bigint,
  p_source text, p_operation_key text, p_payload_hash text
) returns table (task_id uuid, new_version bigint, replayed boolean)
language plpgsql security invoker
set search_path = ''
as $$
declare
  v_project_id uuid;
  v_restricted boolean;
  v_status text;
  v_archived_at timestamptz;
  v_version bigint;
  v_inserted integer;
  v_existing_hash text;
  v_existing_task uuid;
begin
  if p_workspace_id is null or p_actor_id is null or p_task_id is null
     or p_expected_version is null or p_expected_version < 1
     or p_source is null or p_source not in ('slack', 'web')
     or p_operation_key is null or char_length(p_operation_key) not between 1 and 200
     or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid request' using errcode = '22023';
  end if;
  perform 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id and m.id = p_actor_id and m.active for share;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  select t.project_id, p.restricted, t.status, t.archived_at, t.version
    into v_project_id, v_restricted, v_status, v_archived_at, v_version
    from public.tasks t join public.projects p on p.workspace_id = t.workspace_id and p.id = t.project_id
    where t.workspace_id = p_workspace_id and t.id = p_task_id and p.archived_at is null
    for update of t for share of p;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_restricted then
    perform 1 from public.project_members pm where pm.workspace_id = p_workspace_id
      and pm.project_id = v_project_id and pm.member_id = p_actor_id for share;
    if not found then raise exception 'forbidden' using errcode = '42501'; end if;
  end if;
  if v_archived_at is not null then raise exception 'task unavailable' using errcode = 'P0411'; end if;

  insert into public.task_operations (workspace_id, actor_id, source, operation_key, payload_hash)
    values (p_workspace_id, p_actor_id, p_source, p_operation_key, p_payload_hash) on conflict do nothing;
  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    select op.payload_hash, op.task_id into v_existing_hash, v_existing_task
      from public.task_operations op where op.workspace_id = p_workspace_id and op.actor_id = p_actor_id
      and op.source = p_source and op.operation_key = p_operation_key;
    if v_existing_hash is distinct from p_payload_hash or v_existing_task is distinct from p_task_id then
      raise exception 'idempotency conflict' using errcode = 'P0409';
    end if;
    return query select p_task_id, v_version, true;
    return;
  end if;
  if v_version <> p_expected_version then raise exception 'version conflict' using errcode = 'P0410'; end if;
  -- Blocker resolution and configured review are not implemented; fail closed.
  if v_status in ('blocked', 'in_review') then raise exception 'task unavailable' using errcode = 'P0411'; end if;
  if v_status <> 'completed' then
    update public.tasks t set status = 'completed', version = t.version + 1
      where t.workspace_id = p_workspace_id and t.id = p_task_id returning t.version into v_version;
    insert into public.task_activity (workspace_id, task_id, actor_id, source, action, changes)
      values (p_workspace_id, p_task_id, p_actor_id, p_source, 'completed',
        jsonb_build_object('status', jsonb_build_object('from', v_status, 'to', 'completed'), 'version', v_version));
  end if;
  update public.task_operations op set task_id = p_task_id
    where op.workspace_id = p_workspace_id and op.actor_id = p_actor_id
      and op.source = p_source and op.operation_key = p_operation_key;
  return query select p_task_id, v_version, false;
end;
$$;
revoke all on function public.complete_task_transaction(uuid, uuid, uuid, bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_task_transaction(uuid, uuid, uuid, bigint, text, text, text) to service_role;
