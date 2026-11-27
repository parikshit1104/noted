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
do $$ begin
  if has_function_privilege('anon', 'public.list_accessible_projects(uuid,text)', 'EXECUTE') or
     has_function_privilege('authenticated', 'public.list_accessible_projects(uuid,text)', 'EXECUTE') then
    raise exception 'client role can execute task listing';
  end if;
end $$;
set local role service_role;
do $$
declare n bigint;
begin
  select count(*) into n from public.list_accessible_projects('40000000-0000-4000-8000-000000000001', 'TEST_READ_TEAM');
  if n <> 1 then raise exception 'expected only accessible project, got %', n; end if;
  select count(*) into n from public.list_accessible_projects('40000000-0000-4000-8000-000000000002', 'TEST_READ_TEAM');
  if n <> 0 then raise exception 'inactive member can see tasks'; end if;
  select count(*) into n from public.list_accessible_projects('40000000-0000-4000-8000-000000000001', 'WRONG_TEAM');
  if n <> 0 then raise exception 'cross-workspace read allowed'; end if;
end $$;
reset role;
