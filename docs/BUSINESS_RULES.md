# Business rules

Members with project access may create and assign tasks, including to themselves. Title is mandatory; project, deadline and assignee are optional. Default project General and priority Normal; other priorities Urgent, High, Low. Each task has a creator, at most one primary assignee, collaborators, watchers and optional reviewer.

States: To do, In progress, Blocked, In review, Completed. Archive is independent and reversible. Completed tasks can reopen. Overdue is computed. Assignment acknowledgement is independent of status; starting acknowledges, reassignment resets it. Blocking requires a reason and keeps resolution history. Configured review must be enforced. Prevent dependency cycles; authorized overrides require a recorded reason.

Tasks are visible only within authorized projects. Restricted project permissions apply even to administrators; no silent bypass. Every meaningful mutation records actor, timestamp, source and changes. Slack and web use the same domain service.

Default timezone Asia/Kolkata; digest 09:30 on working days. Working hours, holidays and preferences are configurable and suppress unnecessary or duplicate notices.
