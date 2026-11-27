create table public.project_activity (
  workspace_id uuid not null, id uuid not null default gen_random_uuid(), project_id uuid not null,
  actor_id uuid not null, action text not null check (action = 'created'), created_at timestamptz not null default now(),
  primary key (workspace_id,id), foreign key (workspace_id,project_id) references public.projects(workspace_id,id),
  foreign key (workspace_id,actor_id) references public.workspace_members(workspace_id,id)
);
alter table public.project_activity enable row level security;
revoke all on public.project_activity from public,anon,authenticated;

create function public.create_workspace_project(p_workspace_id uuid,p_actor_id uuid,p_name text,p_restricted boolean)
returns table(project_id uuid,created boolean)
language plpgsql security invoker set search_path='' as $$
declare v_project uuid;
begin
 if p_workspace_id is null or p_actor_id is null or p_name is null or char_length(btrim(p_name)) not between 1 and 200 or p_name ~ '[[:cntrl:]]' or p_restricted is null then raise exception 'invalid request' using errcode='22023'; end if;
 perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_actor_id and m.active and m.role='admin' for share;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 insert into public.projects(workspace_id,name,restricted) values(p_workspace_id,btrim(p_name),p_restricted)
   on conflict (workspace_id,name) do nothing returning id into v_project;
 if v_project is null then return query select null::uuid,false; return; end if;
 if p_restricted then insert into public.project_members(workspace_id,project_id,member_id) values(p_workspace_id,v_project,p_actor_id); end if;
 insert into public.project_activity(workspace_id,project_id,actor_id,action) values(p_workspace_id,v_project,p_actor_id,'created');
 return query select v_project,true;
end;
$$;
revoke all on function public.create_workspace_project(uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.create_workspace_project(uuid,uuid,text,boolean) to service_role;
