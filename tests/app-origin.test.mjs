import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAppOrigin } from "../src/lib/security/app-origin.mjs";
test("permits HTTPS and local HTTP origins without open redirect components", () => {
  assert.equal(parseAppOrigin("https://test.example").origin, "https://test.example");
  assert.equal(parseAppOrigin("http://localhost:3000").origin, "http://localhost:3000");
  for (const origin of ["http://example.com", "https://user:pass@example.com", "https://example.com/path", "https://example.com/?next=x", "https://example.com/#frag", "javascript:alert(1)"]) assert.throws(() => parseAppOrigin(origin));
});
