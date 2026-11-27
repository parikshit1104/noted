/** Parse the deliberately narrow Phase 0 command without resolving Slack identities. */
export function parseAssignCommand(text) {
  if (typeof text !== "string" || text.length > 4000) return { ok: false, error: "Invalid command." };
  const match = /^\s*assign\s+(?:<@([UW][A-Z0-9]+)(?:\|[^<>|\s]+)?>|(me)|@?([UW][A-Z0-9]+))\s+([\s\S]*?)\s*$/i.exec(text);
  if (!match) return { ok: false, error: 'Use /task assign @person "Task title".' };
  if (match[3] && match[3] !== match[3].toUpperCase()) return { ok: false, error: "Select a person from Slack’s mention picker or use their Slack member ID." };
  let title = match[4];
  if (title.startsWith('"')) {
    if (title.length < 2 || !title.endsWith('"') || title.slice(1, -1).includes('"')) return { ok: false, error: "Use a single pair of quotes around the title." };
    title = title.slice(1, -1).trim();
  } else if (title.includes('"') || /(?:^|\s)--\S+/.test(title)) {
    return { ok: false, error: "Command options are not available yet; use a plain or quoted title." };
  }
  if (!title || [...title].length > 200 || /[\r\n\x00-\x1f\x7f]/.test(title)) return { ok: false, error: "Title must contain 1–200 characters on one line." };
  return { ok: true, command: { type: "assign", assigneeSlackId: match[2] ? null : (match[1] ?? match[3]), title } };
}
