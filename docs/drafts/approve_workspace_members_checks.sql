-- Synthetic fixtures; caller wraps this script in BEGIN / ROLLBACK.
insert into auth.users (id) values ('41000000-0000-4000-8000-000000000005'), ('41000000-0000-4000-8000-000000000006');
insert into public.workspaces (id, name, slack_team_id) values ('11000000-0000-4000-8000-000000000005', 'Approval test', 'TEST_APPROVAL');
insert into public.workspace_members (workspace_id, id, slack_user_id, role, active) values
 ('11000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000009', 'UADMIN', 'admin', true),
 ('11000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000010', 'UMEMBER', 'member', true),
 ('11000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000011', 'UOFFBOARDED', 'member', false);
do $$ begin
 if has_function_privilege('anon','public.approve_workspace_member(uuid,uuid,text)','EXECUTE') or has_function_privilege('authenticated','public.link_approved_slack_identity(uuid,text,text)','EXECUTE') then raise exception 'client privilege'; end if;
end $$;
set local role service_role;
do $$ declare a record; b record; ok boolean; n integer; begin
 begin
  perform * from public.approve_workspace_member('11000000-0000-4000-8000-000000000005','22000000-0000-4000-8000-000000000010','UNEW');
  raise exception 'member could approve';
 exception when insufficient_privilege then null; end;
 select * into a from public.approve_workspace_member('11000000-0000-4000-8000-000000000005','22000000-0000-4000-8000-000000000009','UNEW');
 select * into b from public.approve_workspace_member('11000000-0000-4000-8000-000000000005','22000000-0000-4000-8000-000000000009','UNEW');
 if not a.created or b.created or a.member_id <> b.member_id then raise exception 'approval replay failed'; end if;
 select count(*) into n from public.workspace_admin_activity where target_member_id=a.member_id;
 if n <> 1 then raise exception 'approval audit failed'; end if;
 select public.link_approved_slack_identity('41000000-0000-4000-8000-000000000005','WRONG_TEAM','UNEW') into ok;
 if ok then raise exception 'cross-team linking allowed'; end if;
 select public.link_approved_slack_identity('41000000-0000-4000-8000-000000000005','TEST_APPROVAL','UNAPPROVED') into ok;
 if ok then raise exception 'unapproved linking allowed'; end if;
 select public.link_approved_slack_identity('41000000-0000-4000-8000-000000000005','TEST_APPROVAL','UOFFBOARDED') into ok;
 if ok then raise exception 'inactive linking allowed'; end if;
 select public.link_approved_slack_identity('41000000-0000-4000-8000-000000000005','TEST_APPROVAL','UNEW') into ok;
 if not ok then raise exception 'approved linking failed'; end if;
 select public.link_approved_slack_identity('41000000-0000-4000-8000-000000000006','TEST_APPROVAL','UNEW') into ok;
 if ok then raise exception 'linked identity replaced'; end if;
end $$;
reset role;
