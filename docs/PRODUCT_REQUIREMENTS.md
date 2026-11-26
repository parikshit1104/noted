# Product requirements

Noted prevents work from being lost across Slack, meetings and conversations for 26 employees. Slack and web are peers; manage work, not employees. Do not implement rankings, scores, timesheets, attendance or surveillance.

All 40 approved features, assigned to implementation phases and testable criteria, are listed in [implementation plan](IMPLEMENTATION_PLAN.md). None is production ready. Initial usage must use synthetic data only.

Targets, not measured claims: task creation under 10 seconds of user interaction; Slack acknowledgement under 3 seconds; normal API p95 under 800 ms; realtime under 3 seconds; support 26 users and test 50 concurrent users; WCAG 2.2 AA; 80% critical logic coverage.

Defaults: title 200 characters, description 20,000, comment 10,000, 5 MB per attachment, five per task, 750 MB storage soft cap and warnings at 70/85/95%, 20 tasks per batch, 50 records per page, 30 days operational logs. These are application defaults, not provider guarantees.
