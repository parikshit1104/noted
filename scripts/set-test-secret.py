#!/usr/bin/env python3
"""Store one test-only server secret without echoing it or printing it to logs."""
from getpass import getpass
from pathlib import Path
import os
import sys

allowed = {"SUPABASE_SECRET_KEY", "SLACK_SIGNING_SECRET", "SLACK_BOT_TOKEN"}
if len(sys.argv) != 2 or sys.argv[1] not in allowed:
    raise SystemExit("Usage: python3 scripts/set-test-secret.py SUPABASE_SECRET_KEY|SLACK_SIGNING_SECRET|SLACK_BOT_TOKEN")
path = Path(__file__).resolve().parent.parent / ".env.local"
if path.is_symlink() or not path.is_file():
    raise SystemExit("Expected a regular repository-local .env.local file.")
name = sys.argv[1]
if not sys.stdin.isatty():
    raise SystemExit("Run this helper in an interactive terminal.")
value = getpass(f"Paste {name} (input hidden): ").strip()
if not value or any(c in value for c in "\r\n\0\"'\\ "):
    raise SystemExit("Invalid secret; no changes made.")
lines = path.read_text().splitlines()
indices = [i for i, line in enumerate(lines) if line.startswith(name + "=")]
if len(indices) != 1:
    raise SystemExit("Expected exactly one matching entry; no changes made.")
lines[indices[0]] = name + "=" + value
# Ensure only the current user can read the local configuration.
os.chmod(path, 0o600)
path.write_text("\n".join(lines) + "\n")
print(f"{name} saved to .env.local; restart the development server to load it.")
