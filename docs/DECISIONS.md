# Architecture decisions

## ADR-001: Modular monolith and PostgreSQL
Use Next.js with shared domain services, Supabase Postgres and RLS. This fits 26 people and allows portable hosting without Redis, microservices or separate search. Transactions and outbox are required; more moving parts are deferred.

## ADR-002: Fail closed before identity integration
Slack endpoint stubs verify signatures but return unavailable; login is informational. This avoids granting access based on authentication alone. Alternative: accept requests immediately; rejected because membership, identity mapping and RLS do not exist.

## ADR-003: No remote operations or schema application yet
Two connected accounts require explicit user selection and project confirmation. The installed Supabase CLI attempted an outside-repository telemetry write and was blocked. Do not bypass the restriction; devise and verify a compliant local workflow first.

## ADR-004: Temporary Node test runner
Node built-in tests exercise signature verification without dependencies when the registry is unavailable. Vitest is planned in package configuration; migrate once dependencies and lockfile can be installed and checked.

## ADR-005: Local build compatibility
Use webpack for the build script and Next.js experimental TypeScript API mode. Turbopack could not bind a local port under this sandbox, and the Next.js TypeScript CLI helper captured empty output. The alternative webpack/API path built successfully. Reassess on Next.js upgrades; this is not proof of deployment compatibility. Application strict checking remains enabled; skipLibCheck avoids incompatible dependency declarations but does not validate those declarations.

## ADR-006: Server-authorized workspace task view
The test workspace view uses a service-role-only, security-invoker function that checks active workspace membership and restricted-project membership in the same database query. This avoids assembling an authorization decision from separate privileged HTTP reads. It is a bounded read of up to 50 tasks, not a production-ready directory or a substitute for complete authorization testing. Slack IDs are displayed until a trustworthy member directory exists.

## ADR-007: Transactional task detail changes
Task title and priority edits use a service-only security-invoker RPC with workspace and project access checks, optimistic versioning, scoped idempotency and activity in one transaction. A previously issued Slack card can become stale after editing; its completion action must fail on the version mismatch. Refreshing cards and other task edits remain future work.

## ADR-008: Comments and task context
Comments are stored in a default-deny table, read and written by service-only access-checking functions. Posting is transactional and idempotent and records an activity entry without copying comment bodies into the audit record. Description and date edits use optimistic version checks. Due dates are date-only and overdue is calculated in Asia/Kolkata in the test interface. This does not implement reminders, attachment storage, or durable Slack synchronization.
