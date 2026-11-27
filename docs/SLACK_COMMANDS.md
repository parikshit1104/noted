# Slack commands

The sandbox uses a single `/task` slash command. Each response is private to the person invoking it. Apart from the existing `assign` command, the Slack user must first sign in to Noted so their active workspace membership is linked. All operations remain subject to the existing workspace and project permissions.

Use `/task help` to see the available commands. Task and project IDs are shown in command results; copy the ID without the surrounding backticks. Task lists show short IDs; project lists show full IDs. Mention a Slack user by selecting them from Slack's mention picker, use `me`, or enter their uppercase Slack member ID such as `U123ABC`. Typing a display name without selecting Slack's suggestion cannot reliably identify a person. Every assignee must also be an active approved Noted member; joining the Slack sandbox alone does not add them to Noted.

- `/task assign me Write release notes` creates a normal-priority task in General. Replace `me` with a mention to assign another active member.
- `/task projects` lists accessible projects; `/task create PROJECT_ID me high Write release notes` creates a task in a chosen project with priority `low`, `normal`, `high`, or `urgent`. Use `none` or a mention in place of `me`.
- `/task mine`, `/task completed`, `/task overdue`, `/task team`, and `/task search release` list tasks. `/task people` lists active members.
- `/task view TASK_ID`, `/task activity TASK_ID`, `/task comments TASK_ID`, and `/task blockers TASK_ID` show task information.
- `/task start TASK_ID`, `/task done TASK_ID`, and `/task reopen TASK_ID` change status when the current status and permissions allow it.
- `/task edit TASK_ID New title`, `/task priority TASK_ID high`, `/task due TASK_ID 2026-12-31`, and `/task description TASK_ID Details` edit a task. Use `none` to clear the due date or description.
- `/task comment TASK_ID Message`, `/task block TASK_ID Reason`, and `/task unblock TASK_ID Resolution` add a comment or manage a blocker.
- `/task reassign TASK_ID me` changes the assignee; use a mention or `none` for another member or no assignee.

Lists use the website's existing database result limits, and Slack responses show at most 20 tasks, 30 people or projects, or 15 comments or blockers. Search filters the returned team-task list, so it is not a full-workspace search. Overdue dates follow the website's Asia/Kolkata timezone. Text commands cannot set a description literally equal to `none`, or contain line breaks. Slack's request deadline and network availability may prevent a response; if a request times out, check the task before invoking a mutation again. Exact redelivery of an invocation uses the same operation key, but a fresh invocation can create a separate operation.

This code requires deployment before new commands work in Slack. Features not yet enabled on the website, including project creation and member provisioning, are not enabled through Slack. Sign-in and sign-out remain website actions. The sandbox's Slack command, interactivity configuration, signing secret and installation must already be configured; no extra Slack scopes are required for these commands.

Verify signatures on original request bytes and freshness before parsing, then verify the configured app, workspace, active membership, and task/project access. Do not scrape conversations. See [Slack request verification](https://docs.slack.dev/authentication/verifying-requests-from-slack/).

Shortcuts: `/task add Title` creates a task for yourself, `/task list` shows your open tasks, and `show`, `complete`, and `note` are aliases for `view`, `done`, and `comment`. Task lists show the first eight characters of each task ID. These short IDs are resolved against the most recent 50 accessible team tasks; if a short ID is ambiguous or absent, use the full task UUID from the website's task URL. Full IDs remain supported.
