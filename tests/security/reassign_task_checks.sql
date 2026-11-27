-- Synthetic fixtures; caller wraps this script in BEGIN / ROLLBACK.
insert into public.workspaces (id, name, slack_team_id) values ('11000000-0000-4000-8000-000000000006', 'Assign test', 'TEST_REASSIGN');
insert into public.workspace_members (workspace_id, id, slack_user_id, active) values
 ('11000000-0000-4000-8000-000000000006', '22000000-0000-4000-8000-000000000012', 'UTESTONE', true),
 ('11000000-0000-4000-8000-000000000006', '22000000-0000-4000-8000-000000000013', 'UTESTTWO', true),
 ('11000000-0000-4000-8000-000000000006', '22000000-0000-4000-8000-000000000014', 'UTESTINACTIVE', false);
insert into public.projects (workspace_id,id,name,restricted) values ('11000000-0000-4000-8000-000000000006','33000000-0000-4000-8000-000000000006','Open',false);
insert into public.projects (workspace_id,id,name,restricted) values ('11000000-0000-4000-8000-000000000006','33000000-0000-4000-8000-000000000007','Restricted',true);
insert into public.project_members (workspace_id,project_id,member_id) values ('11000000-0000-4000-8000-000000000006','33000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000012');
insert into public.tasks (workspace_id,id,project_id,creator_id,assignee_id,title) values ('11000000-0000-4000-8000-000000000006','55000000-0000-4000-8000-000000000007','33000000-0000-4000-8000-000000000007','22000000-0000-4000-8000-000000000012','22000000-0000-4000-8000-000000000012','Restricted');
insert into public.tasks (workspace_id,id,project_id,creator_id,assignee_id,title,acknowledged_at) values ('11000000-0000-4000-8000-000000000006','55000000-0000-4000-8000-000000000006','33000000-0000-4000-8000-000000000006','22000000-0000-4000-8000-000000000012','22000000-0000-4000-8000-000000000012','Test',now());
do $$ begin
 if has_function_privilege('anon','public.reassign_task(uuid,uuid,uuid,bigint,uuid,text,text,text)','EXECUTE') or has_function_privilege('authenticated','public.reassign_task(uuid,uuid,uuid,bigint,uuid,text,text,text)','EXECUTE') then raise exception 'client privilege'; end if;
end $$;
set local role service_role;
do $$ declare a record; b record; n integer; acknowledged timestamptz; begin
 select * into a from public.reassign_task('11000000-0000-4000-8000-000000000006','22000000-0000-4000-8000-000000000012','55000000-0000-4000-8000-000000000006',1,'22000000-0000-4000-8000-000000000013','web','one',repeat('a',64));
 select * into b from public.reassign_task('11000000-0000-4000-8000-000000000006','22000000-0000-4000-8000-000000000012','55000000-0000-4000-8000-000000000006',1,'22000000-0000-4000-8000-000000000013','web','one',repeat('a',64));
 if a.new_version <> 2 or not b.replayed then raise exception 'reassign replay failed'; end if;
 select acknowledged_at into acknowledged from public.tasks where id='55000000-0000-4000-8000-000000000006';
 if acknowledged is not null then raise exception 'acknowledgement not reset'; end if;
 select count(*) into n from public.task_outbox where task_id='55000000-0000-4000-8000-000000000006';
 if n <> 1 then raise exception 'notification not atomic'; end if;
 begin
  perform * from public.reassign_task('11000000-0000-4000-8000-000000000006','22000000-0000-4000-8000-000000000012','55000000-0000-4000-8000-000000000007',1,'22000000-0000-4000-8000-000000000013','web','private',repeat('d',64));
  raise exception 'restricted assignee allowed';
 exception when insufficient_privilege then null; end;
 begin
  perform * from public.reassign_task('11000000-0000-4000-8000-000000000006','22000000-0000-4000-8000-000000000012','55000000-0000-4000-8000-000000000006',2,'22000000-0000-4000-8000-000000000014','web','two',repeat('b',64));
  raise exception 'inactive assignee allowed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
