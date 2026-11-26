-- Synthetic-only; run inside BEGIN / ROLLBACK on the selected test project.
insert into public.workspaces (id,name,slack_team_id) values ('10000000-0000-4000-8000-000000000001','Synthetic notification','TEST_NOTIFICATION_TEAM');
insert into public.workspace_members (workspace_id,id,slack_user_id) values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','UTEST');
insert into public.projects (workspace_id,id,name) values ('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','General');
insert into public.tasks (workspace_id,id,project_id,creator_id,assignee_id,title) values ('10000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Synthetic');
insert into public.task_outbox (workspace_id,id,task_id,recipient_id,event_type) values ('10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','assignment');
do $$ begin
  if has_function_privilege('anon','public.claim_task_notifications(text,uuid,integer)','execute') or has_function_privilege('authenticated','public.claim_task_notifications(text,uuid,integer)','execute') then raise exception 'claim available to client role'; end if;
end $$;
set local role service_role;
do $$
declare n bigint; finished boolean;
begin
  select count(*) into n from public.claim_task_notifications('TEST_NOTIFICATION_TEAM','70000000-0000-4000-8000-000000000001',10);
  if n<>1 then raise exception 'claim failed'; end if;
  select count(*) into n from public.claim_task_notifications('TEST_NOTIFICATION_TEAM','70000000-0000-4000-8000-000000000002',10);
  if n<>0 then raise exception 'lease was not exclusive'; end if;
  select public.finish_task_notification('10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000002',true,30,null) into finished;
  if finished then raise exception 'wrong lease accepted'; end if;
  select public.finish_task_notification('10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001',false,30,'rate_limited') into finished;
  if not finished then raise exception 'retry not scheduled'; end if;
  select count(*) into n from public.claim_task_notifications('TEST_NOTIFICATION_TEAM','70000000-0000-4000-8000-000000000002',10);
  if n<>0 then raise exception 'retry claimed too early'; end if;
  update public.task_outbox set next_attempt_at=now() where id='60000000-0000-4000-8000-000000000001';
  select count(*) into n from public.claim_task_notifications('TEST_NOTIFICATION_TEAM','70000000-0000-4000-8000-000000000002',10);
  if n<>1 then raise exception 'retry claim failed'; end if;
  select public.finish_task_notification('10000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000002',true,30,null) into finished;
  if not finished then raise exception 'delivery completion failed'; end if;
end $$;
reset role;
