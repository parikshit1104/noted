-- Synthetic-only; run inside BEGIN / ROLLBACK against the test project.
insert into auth.users (id) values
 ('40000000-0000-4000-8000-000000000001'), ('40000000-0000-4000-8000-000000000002');
insert into public.workspaces (id, name, slack_team_id) values
 ('10000000-0000-4000-8000-000000000001', 'Synthetic read workspace', 'TEST_READ_TEAM');
insert into public.workspace_members (workspace_id, id, auth_user_id, slack_user_id, active) values
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'TEST_READER', true),
 ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', 'TEST_INACTIVE_READER', false);
insert into public.projects (workspace_id, id, name, restricted) values
 ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'Accessible', false),
 ('10000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002', 'Restricted', true);
insert into public.tasks (workspace_id, id, project_id, creator_id, assignee_id, title) values
 ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Visible'),
 ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Restricted');
insert into public.task_activity (workspace_id, task_id, actor_id, source, action, changes) values
 ('10000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'web', 'created', '{}'::jsonb);
do $$ begin
  if has_function_privilege('anon', 'public.get_task_detail(uuid,text,uuid)', 'EXECUTE') or
     has_function_privilege('authenticated', 'public.get_task_detail(uuid,text,uuid)', 'EXECUTE') then
    raise exception 'client role can execute task listing';
  end if;
end $$;
set local role service_role;
do $$
declare n bigint;
begin
  select count(*) into n from public.get_task_detail('40000000-0000-4000-8000-000000000001', 'TEST_READ_TEAM', '50000000-0000-4000-8000-000000000001');
  if n <> 1 then raise exception 'expected only accessible task, got %', n; end if;
  select jsonb_array_length(activity) into n from public.get_task_detail('40000000-0000-4000-8000-000000000001', 'TEST_READ_TEAM', '50000000-0000-4000-8000-000000000001');
  if n <> 1 then raise exception 'task activity was not returned'; end if;
  select count(*) into n from public.get_task_detail('40000000-0000-4000-8000-000000000001', 'TEST_READ_TEAM', '50000000-0000-4000-8000-000000000002');
  if n <> 0 then raise exception 'restricted task read allowed'; end if;
  select count(*) into n from public.get_task_detail('40000000-0000-4000-8000-000000000002', 'TEST_READ_TEAM', '50000000-0000-4000-8000-000000000001');
  if n <> 0 then raise exception 'inactive member can see tasks'; end if;
  select count(*) into n from public.get_task_detail('40000000-0000-4000-8000-000000000001', 'WRONG_TEAM', '50000000-0000-4000-8000-000000000001');
  if n <> 0 then raise exception 'cross-workspace read allowed'; end if;
end $$;
reset role;
