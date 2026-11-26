-- Draft Phase 0 foundation: intentionally inaccessible to client roles.
-- No migration has been applied or database-tested. Authorization policies,
-- trusted Slack identity provisioning, task mutation functions and outbox follow later.

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  slack_team_id text not null unique,
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id),
  id uuid not null default gen_random_uuid(),
  auth_user_id uuid references auth.users(id),
  slack_user_id text not null,
  role text not null default 'member' check (role in ('member', 'admin')),
  active boolean not null default true,
  primary key (workspace_id, id),
  unique (workspace_id, slack_user_id),
  unique (workspace_id, auth_user_id)
);

create table public.projects (
  workspace_id uuid not null references public.workspaces(id),
  id uuid not null default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  restricted boolean not null default false,
  archived_at timestamptz,
  primary key (workspace_id, id),
  unique (workspace_id, name)
);

create table public.project_members (
  workspace_id uuid not null,
  project_id uuid not null,
  member_id uuid not null,
  primary key (workspace_id, project_id, member_id),
  foreign key (workspace_id, project_id) references public.projects(workspace_id, id),
  foreign key (workspace_id, member_id) references public.workspace_members(workspace_id, id)
);

create table public.tasks (
  workspace_id uuid not null,
  id uuid not null default gen_random_uuid(),
  project_id uuid not null,
  creator_id uuid not null,
  assignee_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  priority text not null default 'normal' check (priority in ('urgent', 'high', 'normal', 'low')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'blocked', 'in_review', 'completed')),
  version bigint not null default 1 check (version > 0),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (workspace_id, id),
  foreign key (workspace_id, project_id) references public.projects(workspace_id, id),
  foreign key (workspace_id, creator_id) references public.workspace_members(workspace_id, id),
  foreign key (workspace_id, assignee_id) references public.workspace_members(workspace_id, id)
);

create index workspace_members_auth_idx on public.workspace_members (auth_user_id) where auth_user_id is not null;
create index project_members_member_idx on public.project_members (workspace_id, member_id);
create index tasks_project_idx on public.tasks (workspace_id, project_id, created_at desc, id);
create index tasks_assignee_idx on public.tasks (workspace_id, assignee_id, status);

-- Default-deny until reviewed access policies and server-side mutation contracts exist.
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.tasks enable row level security;
revoke all on public.workspaces, public.workspace_members, public.projects, public.project_members, public.tasks from anon, authenticated;

-- Durable operation bookkeeping is server-only and has no client policies.
-- The transaction implementation that populates these tables is not yet written.
create table public.task_operations (
  workspace_id uuid not null,
  actor_id uuid not null,
  source text not null check (source in ('slack', 'web')),
  operation_key text not null check (char_length(operation_key) between 1 and 200),
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  task_id uuid,
  created_at timestamptz not null default now(),
  primary key (workspace_id, actor_id, source, operation_key),
  foreign key (workspace_id, actor_id) references public.workspace_members(workspace_id, id),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id)
);

create table public.task_activity (
  workspace_id uuid not null,
  id uuid not null default gen_random_uuid(),
  task_id uuid not null,
  actor_id uuid not null,
  source text not null check (source in ('slack', 'web')),
  action text not null,
  changes jsonb not null,
  created_at timestamptz not null default now(),
  primary key (workspace_id, id),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id),
  foreign key (workspace_id, actor_id) references public.workspace_members(workspace_id, id)
);

create table public.task_outbox (
  workspace_id uuid not null,
  id uuid not null default gen_random_uuid(),
  task_id uuid not null,
  recipient_id uuid not null,
  event_type text not null check (event_type = 'assignment'),
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  primary key (workspace_id, id),
  foreign key (workspace_id, task_id) references public.tasks(workspace_id, id),
  foreign key (workspace_id, recipient_id) references public.workspace_members(workspace_id, id)
);
create index task_activity_task_idx on public.task_activity (workspace_id, task_id, created_at, id);
create index task_outbox_pending_idx on public.task_outbox (created_at) where delivered_at is null;
alter table public.task_operations enable row level security;
alter table public.task_activity enable row level security;
alter table public.task_outbox enable row level security;
revoke all on public.task_operations, public.task_activity, public.task_outbox from anon, authenticated;
