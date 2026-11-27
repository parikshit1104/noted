import type { TaskCommand } from "./task-command.mjs";
export function parseCommandPayload(body: string):
  | { ok: false; error: string }
  | { ok: true; teamId: string; userId: string; appId: string; triggerId: string; command: TaskCommand };
