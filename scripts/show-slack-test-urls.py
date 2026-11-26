#!/usr/bin/env python3
"""Show the sandbox webhook URLs locally; their query string is a secret."""
from pathlib import Path
from urllib.parse import urlencode

path = Path(__file__).resolve().parent.parent / ".env.local"
if path.is_symlink() or not path.is_file():
    raise SystemExit("Expected a regular repository-local .env.local file.")
values = dict(line.split("=", 1) for line in path.read_text().splitlines() if "=" in line and not line.startswith("#"))
secret = values.get("VERCEL_TEST_BYPASS_SECRET", "")
if len(secret) != 32 or not secret.isascii() or not secret.isalnum():
    raise SystemExit("The test webhook bypass is missing or invalid.")
query = urlencode({"x-vercel-protection-bypass": secret})
origin = "https://noted-sandbox-6f94b2.vercel.app"
print("These URLs contain a private bypass secret. Copy each only into the corresponding Slack app setting; do not paste them into chat.")
print(f"Slash command request URL: {origin}/api/slack/commands?{query}")
print(f"Interactivity request URL: {origin}/api/slack/interactions?{query}")
