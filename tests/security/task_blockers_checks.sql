-- Synthetic fixtures; caller wraps this script in BEGIN / ROLLBACK.
insert into auth.users (id) values ('41000000-0000-4000-8000-000000000007'), ('41000000-0000-4000-8000-000000000008');
insert into public.workspaces (id,name,slack_team_id) values ('11000000-0000-4000-8000-000000000007','Blocker test','TEST_BLOCKER');
insert into public.workspace_members(workspace_id,id,auth_user_id,slack_user_id,active) values
 ('11000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000015','41000000-0000-4000-8000-000000000007','UBLOCKACTIVE',true),
 ('11000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000016','41000000-0000-4000-8000-000000000008','UBLOCKINACTIVE',false);
insert into public.projects(workspace_id,id,name,restricted) values
 ('11000000-0000-4000-8000-000000000007','33000000-0000-4000-8000-000000000008','Open',false),
 ('11000000-0000-4000-8000-000000000007','33000000-0000-4000-8000-000000000009','Private',true);
insert into public.tasks(workspace_id,id,project_id,creator_id,assignee_id,title,status) values
 ('11000000-0000-4000-8000-000000000007','55000000-0000-4000-8000-000000000008','33000000-0000-4000-8000-000000000008','22000000-0000-4000-8000-000000000015','22000000-0000-4000-8000-000000000015','Open','in_progress'),
 ('11000000-0000-4000-8000-000000000007','55000000-0000-4000-8000-000000000009','33000000-0000-4000-8000-000000000009','22000000-0000-4000-8000-000000000015','22000000-0000-4000-8000-000000000015','Private','todo');
do $$ begin
 if has_table_privilege('anon','public.task_blockers','SELECT') or has_function_privilege('authenticated','public.change_task_blocker(uuid,uuid,uuid,bigint,text,text,text,text,text)','EXECUTE') then raise exception 'client privilege'; end if;
end $$;
set local role service_role;
do $$ declare a record; b record; n integer; s text; begin
 select * into a from public.change_task_blocker('11000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000015','55000000-0000-4000-8000-000000000008',1,'block','Waiting for input','web','block',repeat('a',64));
 select * into b from public.change_task_blocker('11000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000015','55000000-0000-4000-8000-000000000008',1,'block','Waiting for input','web','block',repeat('a',64));
 if a.new_version <> 2 or not b.replayed then raise exception 'block replay failed'; end if;
 select count(*) into n from public.list_task_blockers('41000000-0000-4000-8000-000000000007','TEST_BLOCKER','55000000-0000-4000-8000-000000000008');
 if n <> 1 then raise exception 'blocker not visible'; end if;
 select count(*) into n from public.list_task_blockers('41000000-0000-4000-8000-000000000008','TEST_BLOCKER','55000000-0000-4000-8000-000000000008');
 if n <> 0 then raise exception 'inactive can read'; end if;
 begin
  perform * from public.change_task_blocker('11000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000015','55000000-0000-4000-8000-000000000009',1,'block','Bad','web','private',repeat('b',64));
  raise exception 'restricted block allowed';
 exception when insufficient_privilege then null; end;
 select * into a from public.change_task_blocker('11000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000015','55000000-0000-4000-8000-000000000008',2,'unblock','Received input','web','unblock',repeat('c',64));
 select status into s from public.tasks where id='55000000-0000-4000-8000-000000000008';
 if a.new_version <> 3 or s <> 'in_progress' then raise exception 'unblock failed to restore status'; end if;
 select count(*) into n from public.task_blockers where task_id='55000000-0000-4000-8000-000000000008' and resolved_at is not null and resolution='Received input';
 if n <> 1 then raise exception 'resolution not retained'; end if;
end $$;
reset role;
