-- Synthetic-only; run inside BEGIN / ROLLBACK against the test project.
insert into public.workspaces (id, name, slack_team_id) values
 ('10000000-0000-4000-8000-000000000001', 'Synthetic completion workspace', 'TEST_COMPLETION_TEAM');
insert into public.workspace_members (workspace_id, id, slack_user_id, active) values
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'TEST_COMPLETE_MEMBER', true),
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', 'TEST_COMPLETE_OTHER', true);
insert into public.projects (workspace_id, id, name, restricted) values
 ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Synthetic restricted', true);
insert into public.project_members (workspace_id, project_id, member_id) values
 ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001');
insert into public.tasks (workspace_id, id, project_id, creator_id, assignee_id, title, status) values
 ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Synthetic', 'todo'),
 ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Blocked', 'blocked');
do $$ begin
  if has_function_privilege('anon', 'public.complete_task_transaction(uuid,uuid,uuid,bigint,text,text,text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.complete_task_transaction(uuid,uuid,uuid,bigint,text,text,text)', 'EXECUTE') then
    raise exception 'client role can execute completion';
  end if;
end $$;
set local role service_role;
do $$
declare version_result bigint; was_replayed boolean; n bigint;
begin
  select new_version, replayed into version_result, was_replayed from public.complete_task_transaction(
    '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001', 1, 'web', 'synthetic-complete', repeat('a',64));
  if version_result <> 2 or was_replayed then raise exception 'completion result invalid'; end if;
  select new_version, replayed into version_result, was_replayed from public.complete_task_transaction(
    '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001', 1, 'web', 'synthetic-complete', repeat('a',64));
  if version_result <> 2 or not was_replayed then raise exception 'completion replay invalid'; end if;
  begin
    perform * from public.complete_task_transaction('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', 1, 'web', 'new-stale-op', repeat('b',64));
    raise exception 'stale version accepted';
  exception when sqlstate 'P0410' then null; end;
  begin
    perform * from public.complete_task_transaction('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000001', 2, 'web', 'unauthorized-op', repeat('c',64));
    raise exception 'restricted project access accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform * from public.complete_task_transaction('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 1, 'web', 'blocked-op', repeat('d',64));
    raise exception 'blocked task completion accepted';
  exception when sqlstate 'P0411' then null; end;
  select count(*) into n from public.task_activity where task_id='50000000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'completion activity count invalid'; end if;
end $$;
reset role;
