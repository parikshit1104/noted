create table public.task_blockers (
  workspace_id uuid not null, id uuid not null default gen_random_uuid(), task_id uuid not null,
  blocked_by uuid not null, reason text not null check (char_length(btrim(reason)) between 1 and 2000),
  previous_status text not null check (previous_status in ('todo','in_progress')),
  created_at timestamptz not null default now(), resolved_at timestamptz, resolved_by uuid,
  resolution text check (resolution is null or char_length(btrim(resolution)) between 1 and 2000),
  primary key (workspace_id,id),
  foreign key (workspace_id,task_id) references public.tasks(workspace_id,id),
  foreign key (workspace_id,blocked_by) references public.workspace_members(workspace_id,id),
  foreign key (workspace_id,resolved_by) references public.workspace_members(workspace_id,id),
  check ((resolved_at is null and resolved_by is null and resolution is null) or (resolved_at is not null and resolved_by is not null and resolution is not null))
);
create unique index task_blockers_one_active_idx on public.task_blockers(workspace_id,task_id) where resolved_at is null;
create index task_blockers_history_idx on public.task_blockers(workspace_id,task_id,created_at desc,id);
alter table public.task_blockers enable row level security;
revoke all on public.task_blockers from public, anon, authenticated;

create function public.list_task_blockers(p_auth_user_id uuid, p_slack_team_id text, p_task_id uuid)
returns table (id uuid, reason text, created_at timestamptz, resolved_at timestamptz, resolution text)
language sql stable security invoker set search_path='' as $$
 select b.id,b.reason,b.created_at,b.resolved_at,b.resolution
 from public.workspaces w
 join public.workspace_members actor on actor.workspace_id=w.id and actor.auth_user_id=p_auth_user_id and actor.active
 join public.tasks t on t.workspace_id=w.id and t.id=p_task_id and t.archived_at is null
 join public.projects p on p.workspace_id=t.workspace_id and p.id=t.project_id and p.archived_at is null
 join public.task_blockers b on b.workspace_id=t.workspace_id and b.task_id=t.id
 where w.slack_team_id=p_slack_team_id and (not p.restricted or exists (select 1 from public.project_members pm where pm.workspace_id=p.workspace_id and pm.project_id=p.id and pm.member_id=actor.id))
 order by b.created_at desc,b.id desc limit 100
$$;
revoke all on function public.list_task_blockers(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.list_task_blockers(uuid,text,uuid) to service_role;

create function public.change_task_blocker(p_workspace_id uuid,p_actor_id uuid,p_task_id uuid,p_expected_version bigint,p_transition text,p_note text,p_source text,p_operation_key text,p_payload_hash text)
returns table (task_id uuid,new_version bigint,replayed boolean)
language plpgsql security invoker set search_path='' as $$
declare v_project_id uuid; v_restricted boolean; v_archived timestamptz; v_version bigint; v_status text; v_next text; v_inserted integer; v_hash text; v_task uuid; v_blocker uuid;
begin
 if p_workspace_id is null or p_actor_id is null or p_task_id is null or p_expected_version is null or p_expected_version < 1
    or p_transition is null or p_transition not in ('block','unblock') or p_note is null or char_length(btrim(p_note)) not between 1 and 2000
    or p_source is null or p_source not in ('web','slack') or p_operation_key is null or char_length(p_operation_key) not between 1 and 200
    or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid request' using errcode='22023'; end if;
 perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_actor_id and m.active for share;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 select t.project_id,p.restricted,t.archived_at,t.version,t.status into v_project_id,v_restricted,v_archived,v_version,v_status
 from public.tasks t join public.projects p on p.workspace_id=t.workspace_id and p.id=t.project_id
 where t.workspace_id=p_workspace_id and t.id=p_task_id and p.archived_at is null for update of t for share of p;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 if v_restricted then
   perform 1 from public.project_members pm where pm.workspace_id=p_workspace_id and pm.project_id=v_project_id and pm.member_id=p_actor_id for share;
   if not found then raise exception 'forbidden' using errcode='42501'; end if;
 end if;
 if v_archived is not null then raise exception 'task unavailable' using errcode='P0411'; end if;
 insert into public.task_operations(workspace_id,actor_id,source,operation_key,payload_hash) values(p_workspace_id,p_actor_id,p_source,p_operation_key,p_payload_hash) on conflict do nothing;
 get diagnostics v_inserted = row_count;
 if v_inserted=0 then
   select op.payload_hash,op.task_id into v_hash,v_task from public.task_operations op where op.workspace_id=p_workspace_id and op.actor_id=p_actor_id and op.source=p_source and op.operation_key=p_operation_key;
   if v_hash is distinct from p_payload_hash or v_task is distinct from p_task_id then raise exception 'idempotency conflict' using errcode='P0409'; end if;
   return query select p_task_id,v_version,true; return;
 end if;
 if v_version <> p_expected_version then raise exception 'version conflict' using errcode='P0410'; end if;
 if p_transition='block' and v_status in ('todo','in_progress') then
   insert into public.task_blockers(workspace_id,task_id,blocked_by,reason,previous_status) values(p_workspace_id,p_task_id,p_actor_id,btrim(p_note),v_status) returning id into v_blocker;
   v_next := 'blocked';
 elsif p_transition='unblock' and v_status='blocked' then
   update public.task_blockers b set resolved_at=now(),resolved_by=p_actor_id,resolution=btrim(p_note)
     where b.workspace_id=p_workspace_id and b.task_id=p_task_id and b.resolved_at is null returning b.id,b.previous_status into v_blocker,v_next;
   if not found then raise exception 'blocker unavailable' using errcode='P0411'; end if;
 else raise exception 'transition unavailable' using errcode='P0411'; end if;
 update public.tasks t set status=v_next,version=t.version+1 where t.workspace_id=p_workspace_id and t.id=p_task_id returning t.version into v_version;
 insert into public.task_activity(workspace_id,task_id,actor_id,source,action,changes) values(p_workspace_id,p_task_id,p_actor_id,p_source,p_transition,jsonb_build_object('blocker_id',v_blocker,'status',jsonb_build_object('from',v_status,'to',v_next),'version',v_version));
 update public.task_operations op set task_id=p_task_id where op.workspace_id=p_workspace_id and op.actor_id=p_actor_id and op.source=p_source and op.operation_key=p_operation_key;
 return query select p_task_id,v_version,false;
end;
$$;
revoke all on function public.change_task_blocker(uuid,uuid,uuid,bigint,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.change_task_blocker(uuid,uuid,uuid,bigint,text,text,text,text,text) to service_role;
