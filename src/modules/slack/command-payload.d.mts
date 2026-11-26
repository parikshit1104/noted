export function parseCommandPayload(body: string):
  | { ok: false; error: string }
  | { ok: true; teamId: string; userId: string; appId: string; triggerId: string; command: { type: "assign"; assigneeSlackId: string; title: string } };
