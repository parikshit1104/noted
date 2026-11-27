# Website test guide (test workspace only)

These checks use synthetic data in the Noted Test workspace and the local development server. This is a partial implementation; it is not a production acceptance checklist. Project and member administration remain disabled pending explicit approval of their draft migrations.

1. Sign in through the approved Slack sandbox account. Sign out and sign back in.
2. Open My tasks. Create a task in an accessible project, choose a priority, and choose yourself or leave it unassigned. Unassigned tasks appear under Team tasks rather than My tasks. Assigning to another active test member requires one to be provisioned first.
3. Search and use the Open, Overdue, All, and Completed filters. These controls apply to the most recent 50 tasks, not the entire workspace.
4. On your task, edit the title and priority, start it, complete it, then use Completed to reopen it. Check the changed state in Team tasks.
5. Open a task by its title. Add a description and due date, and check the Overdue filter using a date before today. Add a comment and inspect activity.
6. In task details, mark the task blocked with a reason, resolve it with a resolution, and check that its previous status is restored. Reassign or unassign an open task; a second active approved member is required to test cross-person assignment.
7. Open Team tasks, search, and switch to Created by me. Open People and Projects. Member names are currently shown as Slack IDs; lists are bounded to the most recent 50 tasks and up to 100 members or projects.
8. Check narrow and wide layouts and keyboard navigation. The user-facing Slack notification is a test integration; stale cards, retry scheduling and notification reconciliation are not fully implemented.

The administrator approval and project creation controls are hidden by default and are not testable until their draft database migrations and activation are specifically authorized. Features such as real directory sync, project membership management, checklists, attachments, dependencies, reminders, robust notification recovery, accessibility audit, and production operations remain incomplete.
