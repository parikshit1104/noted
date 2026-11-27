# API specification

`POST /api/slack/commands` and `POST /api/slack/interactions` verify Slack signatures over the raw request body, enforce a 256 KiB limit, and check the configured test app and workspace. They return 503 unless their respective feature flags are enabled. When enabled, the command handler supports `/task assign @person task title` and the interaction handler supports the completion button, subject to active membership and task authorization. These paths have not been tested against a real Slack installation; the payload limit and retry behavior remain unverified in Slack.

`POST /api/internal/dispatch` is disabled by default and requires a server-side job secret. It claims at most one eligible outbox notification, sends a Slack direct message and records the result. Successful web and Slack task creation schedule one dispatch attempt after the response when enabled. No independent retry scheduler is configured; later eligible work or manual invocation is needed for retries. Delivery can be repeated after an ambiguous failure.

The website uses authenticated server actions for task creation and completion, not public task API routes. Future task endpoints must authenticate server-side, authorize active workspace and project membership, validate input, apply shared business rules, require scoped idempotency keys and versions, and return non-sensitive errors.

The website's test team view invokes the server-only `list_workspace_tasks` RPC after verified membership resolution. That function checks active workspace membership and restricted-project access and returns at most 50 tasks. It exposes Slack IDs as temporary member identifiers; it is not a directory synchronization implementation.
