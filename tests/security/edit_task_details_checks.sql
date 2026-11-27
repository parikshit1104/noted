-- Synthetic fixtures; caller wraps this script in BEGIN / ROLLBACK.
insert into public.workspaces (id, name, slack_team_id) values ('11000000-0000-4000-8000-000000000001', 'Edit test', 'TEST_EDIT');
insert into public.workspace_members (workspace_id, id, slack_user_id, active) values
 ('11000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'TEST_EDIT_ACTIVE', true),
 ('11000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000002', 'TEST_EDIT_INACTIVE', false);
insert into public.projects (workspace_id, id, name, restricted) values
 ('11000000-0000-4000-8000-000000000001', '33000000-0000-4000-8000-000000000001', 'Open', false),
 ('11000000-0000-4000-8000-000000000001', '33000000-0000-4000-8000-000000000002', 'Private', true);
insert into public.tasks (workspace_id, id, project_id, creator_id, assignee_id, title) values
 ('11000000-0000-4000-8000-000000000001', '55000000-0000-4000-8000-000000000001', '33000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'Before'),
 ('11000000-0000-4000-8000-000000000001', '55000000-0000-4000-8000-000000000002', '33000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'Private');
do $$ begin
 if has_function_privilege('anon', 'public.edit_task_details(uuid,uuid,uuid,bigint,text,text,text,text,text)', 'EXECUTE') or has_function_privilege('authenticated', 'public.edit_task_details(uuid,uuid,uuid,bigint,text,text,text,text,text)', 'EXECUTE') then raise exception 'unexpected client execution'; end if;
end $$;
set local role service_role;
do $$ declare r record; n integer; begin
 select * into r from public.edit_task_details('11000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000001',1,'After','high','web','edit1',repeat('a',64));
 if r.new_version <> 2 or r.replayed then raise exception 'edit failed'; end if;
 select * into r from public.edit_task_details('11000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000001',1,'After','high','web','edit1',repeat('a',64));
 if not r.replayed then raise exception 'replay failed'; end if;
 select count(*) into n from public.task_activity where task_id='55000000-0000-4000-8000-000000000001';
 if n <> 1 then raise exception 'audit not exactly once'; end if;
 begin
  perform * from public.edit_task_details('11000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000001',1,'Stale','normal','web','edit2',repeat('b',64));
  raise exception 'stale edit allowed';
 exception when sqlstate 'P0410' then null; end;
 begin
  perform * from public.edit_task_details('11000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000002','55000000-0000-4000-8000-000000000001',2,'Bad','normal','web','edit3',repeat('c',64));
  raise exception 'inactive edit allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform * from public.edit_task_details('11000000-0000-4000-8000-000000000001','22000000-0000-4000-8000-000000000001','55000000-0000-4000-8000-000000000002',1,'Bad','normal','web','edit4',repeat('d',64));
  raise exception 'private edit allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
