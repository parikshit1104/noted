import { parseAssignCommand } from "./assign-command.mjs";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validText = (value, max) => typeof value === "string" && !!value.trim() && [...value.trim()].length <= max && !/[\x00-\x1f\x7f]/.test(value);
export function parseTaskCommand(text, actorSlackId) {
  if (typeof text !== "string" || text.length > 12000) return null;
  const input = text.trim();
  if (!input || input.toLowerCase() === "help") return { type: "help" };
  const quickAdd = /^add\s+(.+)$/i.exec(input);
  if (quickAdd && validText(quickAdd[1], 200)) return { type: "assign", assigneeSlackId: actorSlackId, title: quickAdd[1].trim() };
  const assign = parseAssignCommand(input);
  if (assign.ok) return { ...assign.command, assigneeSlackId: assign.command.assigneeSlackId ?? actorSlackId };
  const create = /^create\s+(\S+)\s+(\S+)\s+(low|normal|high|urgent)\s+(.+)$/i.exec(input);
  if (create && uuid.test(create[1]) && validText(create[4], 200)) {
    const mention = /^(?:<@([UW][A-Z0-9]+)(?:\|[^<>|\s]+)?>|(me)|(none)|@?([UW][A-Z0-9]+))$/i.exec(create[2]);
    if (mention && (!mention[4] || mention[4] === mention[4].toUpperCase())) return { type: "create", projectId: create[1].toLowerCase(), assigneeSlackId: mention[1] ?? (mention[2] ? actorSlackId : mention[4] ?? ""), priority: create[3].toLowerCase(), title: create[4].trim() };
  }
  const simple = /^(mine|list|team|people|projects|completed|overdue)$/i.exec(input);
  if (simple) return { type: simple[1].toLowerCase() === "list" ? "mine" : simple[1].toLowerCase() };
  const search = /^search\s+(.+)$/i.exec(input);
  if (search && validText(search[1], 200)) return { type: "search", value: search[1].trim() };
  const match = /^(view|show|comments|activity|blockers|start|done|complete|reopen|block|unblock|edit|priority|due|description|comment|note|reassign)\s+(\S+)(?:\s+([\s\S]+))?$/i.exec(input);
  if (!match || !(uuid.test(match[2]) || /^[0-9a-f]{8}$/i.test(match[2]))) return null;
  const type = ({ show: "view", complete: "done", note: "comment" })[match[1].toLowerCase()] ?? match[1].toLowerCase(), taskId = match[2].toLowerCase(), value = match[3]?.trim();
  if (["view", "comments", "activity", "blockers", "start", "done", "reopen"].includes(type)) return value ? null : { type, taskId };
  if (type === "reassign") {
    const mention = /^(?:<@([UW][A-Z0-9]+)(?:\|[^<>|\s]+)?>|(me)|(none)|@?([UW][A-Z0-9]+))$/i.exec(value ?? "");
    return mention && (!mention[4] || mention[4] === mention[4].toUpperCase()) ? { type, taskId, value: mention[1] ?? (mention[2] ? actorSlackId : mention[4] ?? "") } : null;
  }
  if (type === "priority") return /^(low|normal|high|urgent)$/i.test(value ?? "") ? { type, taskId, value: value.toLowerCase() } : null;
  if (type === "due") {
    if (value === "none") return { type, taskId, value: "" };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value ? { type, taskId, value } : null;
  }
  return validText(value, type === "comment" ? 10000 : type === "description" ? 12000 : type === "edit" ? 200 : 2000) ? { type, taskId, value } : null;
}
