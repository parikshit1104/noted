#!/usr/bin/env python3
"""Check sandbox webhook authentication without modifying any tasks."""
import hashlib
import hmac
import time
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen

p = Path(__file__).resolve().parent.parent / ".env.local"
if p.is_symlink() or not p.is_file():
    raise SystemExit("Expected a regular repository-local .env.local file.")
v = dict(line.split("=", 1) for line in p.read_text().splitlines() if "=" in line and not line.startswith("#"))
secret, bypass = v.get("SLACK_SIGNING_SECRET"), v.get("VERCEL_TEST_BYPASS_SECRET")
if not secret or not bypass:
    raise SystemExit("Missing test configuration.")
body = urlencode({"team_id": "TNOTAUTH", "user_id": "U123", "api_app_id": v["SLACK_APP_ID"], "command": "/task", "text": "assign <@U123> test", "trigger_id": "test.1"}).encode()
timestamp = str(int(time.time()))
sig = "v0=" + hmac.new(secret.encode(), b"v0:" + timestamp.encode() + b":" + body, hashlib.sha256).hexdigest()
url = "https://noted-sandbox-6f94b2.vercel.app/api/slack/commands?" + urlencode({"x-vercel-protection-bypass": bypass})
request = Request(url, body, {"Content-Type": "application/x-www-form-urlencoded", "X-Slack-Request-Timestamp": timestamp, "X-Slack-Signature": sig})
try:
    with urlopen(request, timeout=15) as response:
        result = response.read(4096).decode()
        if response.status == 200 and "not authorized" in result:
            print("PASS: Signed request reached Noted and an unrelated workspace was rejected.")
        else:
            print("FAIL: Unexpected response (HTTP %s)." % response.status)
except Exception as e:
    print("FAIL: Request could not be verified (%s)." % type(e).__name__)
    raise SystemExit(1)
