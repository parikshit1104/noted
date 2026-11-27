-- Synthetic fixtures; run inside BEGIN / ROLLBACK on the test project.
insert into auth.users (id) values ('41000000-0000-4000-8000-000000000001'), ('41000000-0000-4000-8000-000000000002');
insert into public.workspaces (id, name, slack_team_id) values ('11000000-0000-4000-8000-000000000002', 'Members test', 'TEST_MEMBERS');
insert into public.workspace_members (workspace_id, id, auth_user_id, slack_user_id, active) values
 ('11000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000003', '41000000-0000-4000-8000-000000000001', 'TEST_MEMBER_ACTIVE', true),
 ('11000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000004', '41000000-0000-4000-8000-000000000002', 'TEST_MEMBER_INACTIVE', false);
do $$ begin
 if has_function_privilege('anon', 'public.list_workspace_members(uuid,text)', 'EXECUTE') or has_function_privilege('authenticated', 'public.list_workspace_members(uuid,text)', 'EXECUTE') then raise exception 'unexpected client execution'; end if;
end $$;
set local role service_role;
do $$ declare n integer; begin
 select count(*) into n from public.list_workspace_members('41000000-0000-4000-8000-000000000001', 'TEST_MEMBERS');
 if n <> 1 then raise exception 'expected one active member, got %', n; end if;
 select count(*) into n from public.list_workspace_members('41000000-0000-4000-8000-000000000002', 'TEST_MEMBERS');
 if n <> 0 then raise exception 'inactive actor can read directory'; end if;
 select count(*) into n from public.list_workspace_members('41000000-0000-4000-8000-000000000001', 'WRONG_TEAM');
 if n <> 0 then raise exception 'cross-workspace directory access'; end if;
end $$;
reset role;
