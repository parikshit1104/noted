import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { rejectUntilReady } from "../src/lib/slack/endpoint.ts";

const secret = "test-secret";
function signedRequest(body, timestamp = String(Math.floor(Date.now() / 1000))) {
  const signature = `v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${body}`).digest("hex")}`;
  return new Request("http://localhost/api/slack/commands", { method: "POST", body, headers: { "x-slack-request-timestamp": timestamp, "x-slack-signature": signature } });
}
test("Slack endpoint remains fail-closed for missing secret, bad signatures and valid requests", async () => {
  const original = process.env.SLACK_SIGNING_SECRET;
  try {
    delete process.env.SLACK_SIGNING_SECRET;
    assert.equal((await rejectUntilReady(signedRequest("text=hello"))).status, 503);
    process.env.SLACK_SIGNING_SECRET = secret;
    assert.equal((await rejectUntilReady(new Request("http://localhost", { method: "POST", body: "text=hello" }))).status, 401);
    assert.equal((await rejectUntilReady(signedRequest("text=hello"))).status, 503);
    assert.equal((await rejectUntilReady(signedRequest("text=hello", "1"))).status, 401);
    assert.equal((await rejectUntilReady(signedRequest("x".repeat(256 * 1024 + 1)))).status, 413);
  } finally {
    if (original === undefined) delete process.env.SLACK_SIGNING_SECRET;
    else process.env.SLACK_SIGNING_SECRET = original;
  }
});
