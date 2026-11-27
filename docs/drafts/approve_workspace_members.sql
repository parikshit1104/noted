create table public.workspace_admin_activity (
  workspace_id uuid not null,
  id uuid not null default gen_random_uuid(),
  actor_id uuid not null,
  target_member_id uuid not null,
  action text not null check (action = 'member_approved'),
  created_at timestamptz not null default now(),
  primary key (workspace_id, id),
  foreign key (workspace_id, actor_id) references public.workspace_members(workspace_id, id),
  foreign key (workspace_id, target_member_id) references public.workspace_members(workspace_id, id)
);
alter table public.workspace_admin_activity enable row level security;
revoke all on public.workspace_admin_activity from public, anon, authenticated;

-- Approves one Slack ID within the actor's own workspace. Existing members,
-- including inactive ones, are never reactivated or given a different role.
create function public.approve_workspace_member(p_workspace_id uuid, p_actor_id uuid, p_slack_user_id text)
returns table (member_id uuid, created boolean)
language plpgsql security invoker set search_path = '' as $$
declare v_member uuid;
begin
 if p_workspace_id is null or p_actor_id is null or p_slack_user_id is null or p_slack_user_id !~ '^[UW][A-Z0-9]{2,30}$' then raise exception 'invalid request' using errcode='22023'; end if;
 perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_actor_id and m.active and m.role='admin' for share;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 insert into public.workspace_members (workspace_id, slack_user_id, role, active)
   values (p_workspace_id, p_slack_user_id, 'member', true) on conflict (workspace_id, slack_user_id) do nothing returning id into v_member;
 if v_member is null then
   select m.id into v_member from public.workspace_members m where m.workspace_id=p_workspace_id and m.slack_user_id=p_slack_user_id;
   return query select v_member, false; return;
 end if;
 insert into public.workspace_admin_activity (workspace_id, actor_id, target_member_id, action) values (p_workspace_id, p_actor_id, v_member, 'member_approved');
 return query select v_member, true;
end;
$$;
revoke all on function public.approve_workspace_member(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.approve_workspace_member(uuid,uuid,text) to service_role;

-- Server must verify the user's Slack OIDC identity and team before invoking.
-- This only links a pre-approved active member, never provisions a new one.
create function public.link_approved_slack_identity(p_auth_user_id uuid, p_slack_team_id text, p_slack_user_id text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare v_member uuid;
begin
 if p_auth_user_id is null or p_slack_team_id is null or p_slack_user_id is null then return false; end if;
 update public.workspace_members m set auth_user_id=p_auth_user_id
 from public.workspaces w
 where m.workspace_id=w.id and w.slack_team_id=p_slack_team_id and m.slack_user_id=p_slack_user_id
   and m.active and (m.auth_user_id is null or m.auth_user_id=p_auth_user_id)
 returning m.id into v_member;
 return v_member is not null;
end;
$$;
revoke all on function public.link_approved_slack_identity(uuid,text,text) from public, anon, authenticated;
grant execute on function public.link_approved_slack_identity(uuid,text,text) to service_role;
