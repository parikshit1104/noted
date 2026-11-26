# Database plan (not migrated)

All rows must be scoped by workspace, and project-owned objects by an accessible project; confidential project membership applies to administrators. UUID primary keys and foreign keys enforce tenant consistency; database-generated ticket numbers have a workspace-scoped unique constraint. Indexed workspace/project/assignee/status and keyset ordering support pagination. Optimistic version and transactional idempotency are required. Use `parent_task_id` with cycle prevention for subtasks. Apply RLS to every exposed table, explicit grants, tests for denied access, and protect functions; never rely on user-editable claims.

Proposed entities, not created:

| Entities | Ownership and lifecycle |
|---|---|
| workspaces, workspace_settings, workspace_holidays | Workspace-owned configuration; controlled administrators; timezone and holiday uniqueness. |
| profiles, workspace_members | Stable identity and verified Slack workspace/user IDs, unique per workspace; deactivate rather than delete to retain history. |
| projects, project_members | Workspace-scoped; restricted membership, explicit grants, archive not delete. |
| tasks | Project-scoped; creator, optional assignee/reviewer and parent FKs; title length, status/priority checks, version, archive timestamp; workspace ticket number unique. |
| task_collaborators, task_watchers, task_checklist_items | Task-owned, unique memberships and ordered checklist; visibility follows task. |
| task_dependencies, task_blockers | Same authorized workspace; no self/circular edges; record override reason and blocker resolution history. |
| task_comments, task_attachments, task_activity | Task-scoped; private object references; append-only activity with actor, source and before/after. |
| labels, task_labels, saved_views | Workspace/project scoped; unique names and memberships; saved views owned by member or explicitly shared. |
| notifications, notification_preferences | Recipient-owned; scoped preference, read state and deduplication. |
| slack_installations, slack_message_links | Server-only secrets, verified team IDs and scoped links; never expose restricted message content. |
| processed_requests, event_outbox, notification_deliveries, system_jobs | Server-only; unique scoped operation keys and payload hashes, retry/lease state, bounded attempts and reconciliation. |
| audit_logs | Append-only security/admin audit; restricted readers and explicit retention. |

Use PostgreSQL full-text index for authorized search. Foreign key delete behavior should restrict or preserve historical references; archive for user-facing objects. Retention for audit, request deduplication and confidential data needs company approval, not an invented fixed period. Operational logs default 30 days. Index foreign keys and actual query patterns; constrain cross-workspace references. No production tables should be created prematurely.

A draft migration creates workspace, membership, project, task, operation, activity and outbox tables with RLS enabled and no client grants or policies. It deliberately denies client access and is not a working task system: authorization policies, default General provisioning, append-only audit enforcement, outbox processing and leases, database-backed idempotency and mutation functions are missing. It was applied to the explicitly approved Supabase test project. Catalog inspection confirms RLS enabled, no client SELECT grants and no policies on all eight empty tables; role-based access tests remain pending. The CLI migration file was created with SUPABASE_HOME, temporary files and telemetry controls restricted to the repository. The migration has been run; comprehensive RLS tests remain pending.
