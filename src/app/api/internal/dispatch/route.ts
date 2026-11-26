import { timingSafeEqual } from "node:crypto";
import { dispatchNotifications } from "@/modules/slack/dispatch";

export const runtime = "nodejs";
export const maxDuration = 30;

function sameSecret(actual: string | null, expected: string) {
  if (!actual || !expected) return false;
  const a = Buffer.from(actual), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
export async function POST(request: Request) {
  const secret = process.env.INTERNAL_JOB_SECRET;
  if (!secret || !sameSecret(request.headers.get("x-noted-job-secret"), secret)) return new Response("Unauthorized", { status: 401 });
  return dispatchNotifications();
}
