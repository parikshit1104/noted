type Notification = { outbox_id: string; workspace_id: string; task_id: string; task_title: string; task_version: number; slack_user_id: string };
export function sendAssignmentNotification(options: { token: string; item: Notification; request?: typeof fetch }): Promise<{ ok: true } | { ok: false; retry: number; error: string }>;
