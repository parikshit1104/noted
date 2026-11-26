import { readSlackBody } from "./body.mjs";
import { verifySlackRequest } from "./verify.mjs";
export async function rejectUntilReady(request: Request) {
  const secret = process.env.SLACK_SIGNING_SECRET;
  if (!secret) return new Response("Service unavailable", { status: 503 });
  const body = await readSlackBody(request);
  if (body === null) return new Response("Payload too large", { status: 413 });
  if (!verifySlackRequest({ body, timestamp: request.headers.get("x-slack-request-timestamp"), signature: request.headers.get("x-slack-signature"), secret })) return new Response("Unauthorized", { status: 401 });
  return new Response("Noted is not enabled yet.", { status: 503 });
}
