-- Requires the uncommitted draft function in the same transaction. Synthetic data
-- only; caller must wrap the draft and this file in BEGIN and ROLLBACK.
insert into public.workspaces (id, name, slack_team_id)
values ('10000000-0000-4000-8000-000000000001', 'Synthetic test workspace', 'TEST_NOTED_PHASE0');
insert into public.workspace_members (workspace_id, id, slack_user_id, active) values
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'TEST_ACTOR', true),
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'TEST_ASSIGNEE', true),
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000003', 'TEST_INACTIVE', false),
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000004', 'TEST_NO_PROJECT_ACCESS', true);
insert into public.projects (workspace_id, id, name, restricted)
values ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Synthetic restricted', true);
insert into public.project_members (workspace_id, project_id, member_id) values
 ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002');

do $$
begin
  if has_function_privilege('anon', 'public.create_task_transaction(uuid,uuid,uuid,uuid,text,text,text,text,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.create_task_transaction(uuid,uuid,uuid,uuid,text,text,text,text,text)', 'EXECUTE') then
    raise exception 'client roles can execute privileged task transaction';
  end if;
end $$;

set local role service_role;
do $$
declare
  first_task uuid;
  second_task uuid;
  was_replayed boolean;
  row_count bigint;
begin
  select task_id, replayed into first_task, was_replayed from public.create_task_transaction(
    '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002',
    'Synthetic task', 'normal', 'slack', 'synthetic-operation', repeat('a', 64));
  if first_task is null or was_replayed then raise exception 'creation result invalid'; end if;
  select task_id, replayed into second_task, was_replayed from public.create_task_transaction(
    '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002',
    'Synthetic task', 'normal', 'slack', 'synthetic-operation', repeat('a', 64));
  if second_task is distinct from first_task or not was_replayed then raise exception 'replay invalid'; end if;
  begin
    perform * from public.create_task_transaction(
      '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002',
      'Different task', 'normal', 'slack', 'synthetic-operation', repeat('b', 64));
    raise exception 'conflicting reuse was accepted';
  exception when sqlstate 'P0409' then null;
  end;
  begin
    perform * from public.create_task_transaction(
      '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000003', null,
      'Unauthorized', 'normal', 'slack', 'synthetic-denied', repeat('c', 64));
    raise exception 'inactive actor was accepted';
  exception when insufficient_privilege then null;
  end;
  begin
    perform * from public.create_task_transaction(
      '10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001',
      '20000000-0000-4000-8000-000000000004', null,
      'Unauthorized', 'normal', 'web', 'synthetic-no-access', repeat('d', 64));
    raise exception 'non-member was accepted in restricted project';
  exception when insufficient_privilege then null;
  end;
  select count(*) into row_count from public.tasks where workspace_id = '10000000-0000-4000-8000-000000000001';
  if row_count <> 1 then raise exception 'unexpected task count'; end if;
  select count(*) into row_count from public.task_activity where task_id = first_task;
  if row_count <> 1 then raise exception 'unexpected activity count'; end if;
  select count(*) into row_count from public.task_outbox where task_id = first_task;
  if row_count <> 1 then raise exception 'unexpected outbox count'; end if;
end $$;
reset role;
