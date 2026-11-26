import { test } from "node:test";
import assert from "node:assert/strict";
import { readSlackBody } from "../src/lib/slack/body.mjs";

const request = (body, headers = {}) => new Request("http://localhost", { method: "POST", body, headers });
test("reads raw UTF-8 bodies up to the byte limit", async () => {
  assert.equal(await readSlackBody(request("aé"), 3), "aé");
  assert.equal(await readSlackBody(request("aé"), 2), null);
});
test("rejects oversized streams even with absent or inaccurate Content-Length", async () => {
  assert.equal(await readSlackBody(request("12345"), 4), null);
  assert.equal(await readSlackBody(request("12345", { "content-length": "1" }), 4), null);
  assert.equal(await readSlackBody(request("1", { "content-length": "5" }), 4), null);
});
