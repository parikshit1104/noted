import { createHmac, timingSafeEqual } from "node:crypto";

/** Verify the original raw body before parsing. Reject timestamps outside five minutes. */
export function verifySlackRequest({ body, timestamp, signature, secret, now = Date.now() }) {
  if (typeof body !== "string" || typeof secret !== "string" || !secret || typeof timestamp !== "string" || !/^\d{1,12}$/.test(timestamp) || typeof signature !== "string" || !/^v0=[0-9a-f]{64}$/.test(signature)) return false;
  const seconds = Number(timestamp);
  if (!Number.isSafeInteger(seconds) || Math.abs(now / 1000 - seconds) > 300) return false;
  const expected = Buffer.from(`v0=${createHmac("sha256", secret).update(`v0:${timestamp}:${body}`, "utf8").digest("hex")}`);
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
