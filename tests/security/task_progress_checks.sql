-- Synthetic fixtures; run inside BEGIN / ROLLBACK on the test project.
insert into public.workspaces (id, name, slack_team_id) values ('11000000-0000-4000-8000-000000000003', 'Progress test', 'TEST_PROGRESS');
insert into public.workspace_members (workspace_id, id, slack_user_id, active) values
 ('11000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000005', 'TEST_PROGRESS_ASSIGNEE', true),
 ('11000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000006', 'TEST_PROGRESS_OTHER', true);
insert into public.projects (workspace_id, id, name, restricted) values ('11000000-0000-4000-8000-000000000003', '33000000-0000-4000-8000-000000000003', 'Open', false);
insert into public.tasks (workspace_id, id, project_id, creator_id, assignee_id, title) values ('11000000-0000-4000-8000-000000000003', '55000000-0000-4000-8000-000000000003', '33000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000005', 'Progress');
do $$ begin
 if has_function_privilege('anon', 'public.transition_task_progress(uuid,uuid,uuid,bigint,text,text,text,text)', 'EXECUTE') or has_function_privilege('authenticated', 'public.transition_task_progress(uuid,uuid,uuid,bigint,text,text,text,text)', 'EXECUTE') then raise exception 'unexpected client execution'; end if;
end $$;
set local role service_role;
do $$ declare r record; s text; acknowledged timestamptz; begin
 begin
  perform * from public.transition_task_progress('11000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000006','55000000-0000-4000-8000-000000000003',1,'start','web','wrong',repeat('a',64));
  raise exception 'other member started task';
 exception when insufficient_privilege then null; end;
 select * into r from public.transition_task_progress('11000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000005','55000000-0000-4000-8000-000000000003',1,'start','web','start',repeat('b',64));
 if r.new_version <> 2 or r.replayed then raise exception 'start failed'; end if;
 select status, acknowledged_at into s, acknowledged from public.tasks where id='55000000-0000-4000-8000-000000000003';
 if s <> 'in_progress' or acknowledged is null then raise exception 'start did not acknowledge'; end if;
 select * into r from public.transition_task_progress('11000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000005','55000000-0000-4000-8000-000000000003',1,'start','web','start',repeat('b',64));
 if not r.replayed then raise exception 'replay failed'; end if;
 begin
  perform * from public.transition_task_progress('11000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000005','55000000-0000-4000-8000-000000000003',1,'reopen','web','stale',repeat('c',64));
  raise exception 'stale transition allowed';
 exception when sqlstate 'P0410' then null; end;
 begin
  perform * from public.transition_task_progress('11000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000005','55000000-0000-4000-8000-000000000003',2,'reopen','web','invalid',repeat('d',64));
  raise exception 'invalid transition allowed';
 exception when sqlstate 'P0411' then null; end;
 update public.tasks set status = 'completed', version = 3 where id = '55000000-0000-4000-8000-000000000003';
 select * into r from public.transition_task_progress('11000000-0000-4000-8000-000000000003','22000000-0000-4000-8000-000000000005','55000000-0000-4000-8000-000000000003',3,'reopen','web','reopen',repeat('e',64));
 select status into s from public.tasks where id='55000000-0000-4000-8000-000000000003';
 if r.new_version <> 4 or s <> 'todo' then raise exception 'reopen failed'; end if;
end $$;
reset role;
