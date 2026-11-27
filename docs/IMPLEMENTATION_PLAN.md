# Implementation plan

The feature acceptance criteria below remain the target; several website and Slack test slices are implemented but no phase is complete. See PROGRESS.md for current capabilities and verification. Acceptance requires positive and negative coverage plus integration tests where applicable; a test slice does not establish production readiness.

| Phase | Objective and dependencies | Exit criteria and verification |
|---|---|---|
| 0 | Feasibility; selected account/project, synthetic data, approved test Slack workspace and safe local tooling. | Demonstrate authorized Slack OIDC and denial, signed `/task assign`, one persisted mutation under duplicates, web visibility, delivered card and shared completion, unauthorized denial, failed delivery recovery and serverless build. Integration, security and failure tests required; Slack sign-in, one assignment and website task visibility were manually exercised in the test workspace. |
| 1 | Foundation, local dependencies, lockfile, strict tooling and CI; follows prerequisite discovery. | Reproducible clean install; lint, types, unit tests and production build pass; no secrets; environment configuration reviewed. |
| 2 | Identity, directory and authorization; depends on 0–1 and verified workspace identity design. | Automated allowed/denied RLS, offboarding and session tests pass; test Slack OIDC configuration confirmed. |
| 3 | Shared task engine and audit; depends on 2. | Transaction, idempotency, concurrency, permission, cycle and activity tests pass using local database migrations. |
| 4 | Website and projects; depends on 3. | Authorized task flows, filters, accessible list and board covered by integration and E2E tests. |
| 5 | Complete Slack; depends on 2–3 and approved test Slack app. | Commands, signature, team/actor auth, cards and batch covered by integration tests; no private leaks. |
| 6 | Automation, notifications, recovery and operations; depends on 3–5 and approved storage. | Outbox retry, rate limits, duplicate delivery, preferences and isolated restore tested. |
| 7 | Security, accessibility, performance and reliability audit; depends on 2–6. | RLS/security, WCAG 2.2 AA, 50-user load, 80% critical logic coverage, measured p95 and failure recovery; resolve critical/high findings. |
| 8 | Controlled internal pilot and rollout; depends on 7, company approval and compliant production hosting. | Release gates in DEPLOYMENT.md satisfied; maintainers, retention, recovery and offboarding approved. |

## Feature traceability and acceptance

| ID | Phase | Testable acceptance criterion |
|---|---:|---|
| USR-01 | 2 | Slack OIDC sign-in establishes a verified session. |
| USR-02 | 2 | approved active workspace members alone gain access. |
| USR-03 | 2 | directory sync maps verified Slack IDs and handles deactivation. |
| USR-04 | 2 | admin and member roles enforce distinct permissions. |
| USR-05 | 2 | offboarded users immediately lose access while history remains. |
| TSK-01 | 3 | authorized users create, edit, assign and reassign tasks. |
| TSK-02 | 3 | priority defaults to Normal and deadlines are optional. |
| TSK-03 | 3 | subtasks and checklists persist with task access rules. |
| TSK-04 | 3 | comments and private attachments enforce permissions and limits. |
| TSK-05 | 3 | cycles are rejected and authorized overrides record reasons. |
| TSK-06 | 3 | start acknowledges and reassignment resets acknowledgement. |
| TSK-07 | 3 | blocking requires a reason and resolution history remains. |
| TSK-08 | 3 | each meaningful mutation atomically records actor, source and changes. |
| TSK-09 | 3 | archive and restore preserve the prior workflow state. |
| SLK-01 | 5 | supported slash commands validate and invoke shared services. |
| SLK-02 | 5 | explicit message shortcut creates a task without leaking private content. |
| SLK-03 | 5 | interactive cards reflect authorized current task state. |
| SLK-04 | 5 | assignment notifications reach authorized recipients with retries. |
| SLK-05 | 5 | Slack mutations enforce the same rules as website mutations. |
| SLK-06 | 5 | App Home displays only the member’s authorized tasks. |
| SLK-07 | 5 | batch validates up to 20 tasks and requires confirmation. |
| WEB-01 | 4 | my tasks displays authorized assignments and blockers. |
| WEB-02 | 4 | assigned-by-me shows relevant state and acknowledgement. |
| WEB-03 | 4 | team board excludes inaccessible projects. |
| WEB-04 | 4 | list and Kanban offer accessible status updates. |
| WEB-05 | 4 | projects show only authorized membership and archive state. |
| WEB-06 | 4 | search and filters return only authorized results. |
| WEB-07 | 4 | task details show and edit authorized data. |
| WEB-08 | 4 | inbox shows recipient notifications and read state. |
| AUT-01 | 6 | digest respects local working days and preferences. |
| AUT-02 | 6 | deadline reminders respect working days and deduplication. |
| AUT-03 | 6 | unacknowledged assignments trigger the next working day. |
| AUT-04 | 6 | blocker notifications reach appropriate authorized participants. |
| AUT-05 | 6 | failed delivery retries with bounded backoff and reconciliation. |
| ADM-01 | 6 | authorized administrators manage workspace settings. |
| ADM-02 | 4 | project admins manage membership and archive state. |
| ADM-03 | 6 | encrypted backups restore in an isolated exercise. |
| ADM-04 | 2 | access policies deny inactive and unauthorized members. |
| ADM-05 | 3 | audit records are append-only and restricted. |
| ADM-06 | 6 | operators can observe failures without leaking secrets. |
