create table public.task_comments (
  workspace_id uuid not null,
  id uuid not null default gen_random_uuid(),
  task_id uuid not null,
  author_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  source text not null check (source in ('web', 'slack')),
  operation_key text not null check (char_length(operation_key) between 1 and 200),
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  primary key (workspace_id, id),
  unique (workspace_id, author_id, source, operation_key),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id),
  foreign key (workspace_id, author_id) references public.workspace_members(workspace_id, id)
);
create index task_comments_task_idx on public.task_comments (workspace_id, task_id, created_at, id);
alter table public.task_comments enable row level security;
revoke all on public.task_comments from public, anon, authenticated;

create function public.list_task_comments(p_auth_user_id uuid, p_slack_team_id text, p_task_id uuid)
returns table (id uuid, body text, author_slack_id text, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
 select c.id, c.body, author.slack_user_id, c.created_at
 from public.workspaces w
 join public.workspace_members actor on actor.workspace_id = w.id and actor.auth_user_id = p_auth_user_id and actor.active
 join public.tasks t on t.workspace_id = w.id and t.id = p_task_id and t.archived_at is null
 join public.projects p on p.workspace_id = t.workspace_id and p.id = t.project_id and p.archived_at is null
 join public.task_comments c on c.workspace_id = t.workspace_id and c.task_id = t.id
 join public.workspace_members author on author.workspace_id = c.workspace_id and author.id = c.author_id
 where w.slack_team_id = p_slack_team_id
   and (not p.restricted or exists (select 1 from public.project_members pm where pm.workspace_id = p.workspace_id and pm.project_id = p.id and pm.member_id = actor.id))
 order by c.created_at desc, c.id desc limit 100
$$;
revoke all on function public.list_task_comments(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.list_task_comments(uuid,text,uuid) to service_role;

create function public.add_task_comment(p_workspace_id uuid, p_actor_id uuid, p_task_id uuid, p_body text, p_source text, p_operation_key text, p_payload_hash text)
returns table (comment_id uuid, replayed boolean)
language plpgsql security invoker set search_path = '' as $$
declare v_project_id uuid; v_restricted boolean; v_archived_at timestamptz; v_comment uuid; v_hash text; v_task uuid;
begin
 if p_workspace_id is null or p_actor_id is null or p_task_id is null or p_body is null or char_length(btrim(p_body)) not between 1 and 10000
    or p_source is null or p_source not in ('web','slack') or p_operation_key is null or char_length(p_operation_key) not between 1 and 200
    or p_payload_hash is null or p_payload_hash !~ '^[0-9a-f]{64}$' then raise exception 'invalid request' using errcode='22023'; end if;
 perform 1 from public.workspace_members m where m.workspace_id=p_workspace_id and m.id=p_actor_id and m.active for share;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 select t.project_id, p.restricted, t.archived_at into v_project_id, v_restricted, v_archived_at
   from public.tasks t join public.projects p on p.workspace_id=t.workspace_id and p.id=t.project_id
   where t.workspace_id=p_workspace_id and t.id=p_task_id and p.archived_at is null for share of t, p;
 if not found then raise exception 'forbidden' using errcode='42501'; end if;
 if v_restricted then
   perform 1 from public.project_members pm where pm.workspace_id=p_workspace_id and pm.project_id=v_project_id and pm.member_id=p_actor_id for share;
   if not found then raise exception 'forbidden' using errcode='42501'; end if;
 end if;
 if v_archived_at is not null then raise exception 'task unavailable' using errcode='P0411'; end if;
 insert into public.task_comments (workspace_id, task_id, author_id, body, source, operation_key, payload_hash)
   values (p_workspace_id, p_task_id, p_actor_id, btrim(p_body), p_source, p_operation_key, p_payload_hash)
   on conflict (workspace_id, author_id, source, operation_key) do nothing returning id into v_comment;
 if v_comment is null then
   select c.id, c.payload_hash, c.task_id into v_comment, v_hash, v_task from public.task_comments c
     where c.workspace_id=p_workspace_id and c.author_id=p_actor_id and c.source=p_source and c.operation_key=p_operation_key;
   if v_hash is distinct from p_payload_hash or v_task is distinct from p_task_id then raise exception 'idempotency conflict' using errcode='P0409'; end if;
   return query select v_comment, true; return;
 end if;
 insert into public.task_activity (workspace_id, task_id, actor_id, source, action, changes)
   values (p_workspace_id, p_task_id, p_actor_id, p_source, 'commented', jsonb_build_object('comment_id', v_comment));
 return query select v_comment, false;
end;
$$;
revoke all on function public.add_task_comment(uuid,uuid,uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.add_task_comment(uuid,uuid,uuid,text,text,text,text) to service_role;
