-- Server-only durable delivery leases. Slack delivery can be duplicated after a
-- network failure; no exactly-once external delivery guarantee is made.
alter table public.task_outbox
  add column lease_token uuid,
  add column lease_until timestamptz,
  add column next_attempt_at timestamptz not null default now(),
  add column failed_at timestamptz,
  add column last_error_code text;

create function public.claim_task_notifications(p_team_id text, p_lease_token uuid, p_limit integer)
returns table (outbox_id uuid, workspace_id uuid, task_id uuid, task_title text, task_version bigint, slack_user_id text)
language plpgsql security invoker set search_path = '' as $$
begin
  if p_team_id is null or p_lease_token is null or p_limit is null or p_limit not between 1 and 20 then
    raise exception 'invalid request' using errcode='22023';
  end if;
  return query
  with candidates as (
    select o.workspace_id, o.id
    from public.task_outbox o
    join public.workspaces w on w.id=o.workspace_id and w.slack_team_id=p_team_id
    join public.tasks t on t.workspace_id=o.workspace_id and t.id=o.task_id
    join public.projects p on p.workspace_id=t.workspace_id and p.id=t.project_id
    join public.workspace_members m on m.workspace_id=o.workspace_id and m.id=o.recipient_id and m.active
    where o.delivered_at is null and o.failed_at is null and o.attempts < 8
      and o.next_attempt_at <= now() and (o.lease_until is null or o.lease_until < now())
      and t.archived_at is null and t.status <> 'completed' and t.assignee_id=o.recipient_id and p.archived_at is null
      and (not p.restricted or exists (select 1 from public.project_members pm
        where pm.workspace_id=p.workspace_id and pm.project_id=p.id and pm.member_id=m.id))
    order by o.created_at, o.id
    for update of o skip locked limit p_limit
  ), claimed as (
    update public.task_outbox o set lease_token=p_lease_token, lease_until=now()+interval '60 seconds', attempts=o.attempts+1
    from candidates c where o.workspace_id=c.workspace_id and o.id=c.id
    returning o.workspace_id,o.id,o.task_id,o.recipient_id
  )
  select c.id,c.workspace_id,c.task_id,t.title,t.version,m.slack_user_id
  from claimed c join public.tasks t on t.workspace_id=c.workspace_id and t.id=c.task_id
    join public.workspace_members m on m.workspace_id=c.workspace_id and m.id=c.recipient_id;
end $$;

create function public.finish_task_notification(p_workspace_id uuid, p_outbox_id uuid, p_lease_token uuid, p_delivered boolean, p_retry_seconds integer, p_error_code text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare changed integer;
begin
  if p_workspace_id is null or p_outbox_id is null or p_lease_token is null or p_delivered is null
     or p_retry_seconds is null or p_retry_seconds not between 1 and 86400
     or (p_error_code is not null and p_error_code !~ '^[a-z0-9_]{1,60}$') then
    raise exception 'invalid request' using errcode='22023';
  end if;
  update public.task_outbox o set
    delivered_at=case when p_delivered then now() else null end,
    failed_at=case when not p_delivered and o.attempts >= 8 then now() else null end,
    next_attempt_at=case when p_delivered then o.next_attempt_at else now()+make_interval(secs => p_retry_seconds) end,
    last_error_code=case when p_delivered then null else coalesce(p_error_code,'delivery_failed') end,
    lease_token=null, lease_until=null
  where o.workspace_id=p_workspace_id and o.id=p_outbox_id and o.lease_token=p_lease_token
    and o.lease_until > now() and o.delivered_at is null and o.failed_at is null;
  get diagnostics changed = row_count;
  return changed=1;
end $$;
revoke all on function public.claim_task_notifications(text,uuid,integer) from public, anon, authenticated;
revoke all on function public.finish_task_notification(uuid,uuid,uuid,boolean,integer,text) from public, anon, authenticated;
grant execute on function public.claim_task_notifications(text,uuid,integer) to service_role;
grant execute on function public.finish_task_notification(uuid,uuid,uuid,boolean,integer,text) to service_role;
