-- Synthetic fixtures; caller wraps this script in BEGIN / ROLLBACK.
insert into auth.users (id) values ('41000000-0000-4000-8000-000000000003'), ('41000000-0000-4000-8000-000000000004');
insert into public.workspaces (id, name, slack_team_id) values ('11000000-0000-4000-8000-000000000004', 'Comments test', 'TEST_COMMENTS');
insert into public.workspace_members (workspace_id, id, auth_user_id, slack_user_id, active) values
 ('11000000-0000-4000-8000-000000000004', '22000000-0000-4000-8000-000000000007', '41000000-0000-4000-8000-000000000003', 'TEST_COMMENT_ACTIVE', true),
 ('11000000-0000-4000-8000-000000000004', '22000000-0000-4000-8000-000000000008', '41000000-0000-4000-8000-000000000004', 'TEST_COMMENT_INACTIVE', false);
insert into public.projects (workspace_id, id, name, restricted) values
 ('11000000-0000-4000-8000-000000000004', '33000000-0000-4000-8000-000000000004', 'Open', false),
 ('11000000-0000-4000-8000-000000000004', '33000000-0000-4000-8000-000000000005', 'Private', true);
insert into public.tasks (workspace_id, id, project_id, creator_id, assignee_id, title) values
 ('11000000-0000-4000-8000-000000000004', '55000000-0000-4000-8000-000000000004', '33000000-0000-4000-8000-000000000004', '22000000-0000-4000-8000-000000000007', '22000000-0000-4000-8000-000000000007', 'Open'),
 ('11000000-0000-4000-8000-000000000004', '55000000-0000-4000-8000-000000000005', '33000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000007', '22000000-0000-4000-8000-000000000007', 'Private');
do $$ begin
 if has_table_privilege('anon','public.task_comments','SELECT') or has_table_privilege('authenticated','public.task_comments','SELECT') or has_function_privilege('anon','public.add_task_comment(uuid,uuid,uuid,text,text,text,text)','EXECUTE') or has_function_privilege('authenticated','public.list_task_comments(uuid,text,uuid)','EXECUTE') then raise exception 'client privilege'; end if;
end $$;
set local role service_role;
do $$ declare a record; b record; n integer; begin
 select * into a from public.add_task_comment('11000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000007','55000000-0000-4000-8000-000000000004','Test comment','web','once',repeat('a',64));
 select * into b from public.add_task_comment('11000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000007','55000000-0000-4000-8000-000000000004','Test comment','web','once',repeat('a',64));
 if a.comment_id is null or not b.replayed or a.comment_id <> b.comment_id then raise exception 'replay failed'; end if;
 select count(*) into n from public.list_task_comments('41000000-0000-4000-8000-000000000003','TEST_COMMENTS','55000000-0000-4000-8000-000000000004');
 if n <> 1 then raise exception 'expected one comment'; end if;
 select count(*) into n from public.list_task_comments('41000000-0000-4000-8000-000000000004','TEST_COMMENTS','55000000-0000-4000-8000-000000000004');
 if n <> 0 then raise exception 'inactive can read'; end if;
 begin
  perform * from public.add_task_comment('11000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000007','55000000-0000-4000-8000-000000000005','No','web','private',repeat('b',64));
  raise exception 'restricted comment allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform * from public.add_task_comment('11000000-0000-4000-8000-000000000004','22000000-0000-4000-8000-000000000007','55000000-0000-4000-8000-000000000004','Different','web','once',repeat('c',64));
  raise exception 'conflicting replay allowed';
 exception when sqlstate 'P0409' then null; end;
end $$;
reset role;
