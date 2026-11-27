-- Synthetic fixtures; caller wraps this script in BEGIN / ROLLBACK.
insert into public.workspaces(id,name,slack_team_id) values ('11000000-0000-4000-8000-000000000008','Project test','TEST_PROJECT');
insert into public.workspace_members(workspace_id,id,slack_user_id,role,active) values
 ('11000000-0000-4000-8000-000000000008','22000000-0000-4000-8000-000000000017','UPROJECTADMIN','admin',true),
 ('11000000-0000-4000-8000-000000000008','22000000-0000-4000-8000-000000000018','UPROJECTMEMBER','member',true);
do $$ begin
 if has_function_privilege('authenticated','public.create_workspace_project(uuid,uuid,text,boolean)','EXECUTE') then raise exception 'client privilege'; end if;
end $$;
set local role service_role;
do $$ declare a record; b record; n integer; begin
 begin
  perform * from public.create_workspace_project('11000000-0000-4000-8000-000000000008','22000000-0000-4000-8000-000000000018','No',false);
  raise exception 'member created project';
 exception when insufficient_privilege then null; end;
 select * into a from public.create_workspace_project('11000000-0000-4000-8000-000000000008','22000000-0000-4000-8000-000000000017','Private test',true);
 select * into b from public.create_workspace_project('11000000-0000-4000-8000-000000000008','22000000-0000-4000-8000-000000000017','Private test',true);
 if not a.created or b.created or a.project_id is null then raise exception 'creation or duplicate check failed'; end if;
 select count(*) into n from public.project_members where project_id=a.project_id and member_id='22000000-0000-4000-8000-000000000017';
 if n <> 1 then raise exception 'creator access missing'; end if;
 select count(*) into n from public.project_activity where project_id=a.project_id;
 if n <> 1 then raise exception 'audit missing'; end if;
end $$;
reset role;
