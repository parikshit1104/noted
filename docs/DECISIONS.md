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
