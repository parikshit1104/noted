import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import assert from "node:assert/strict";

// Runs entirely in memory. This approximates the Supabase roles needed by the
// migration; it does not prove Supabase platform security or real concurrency.
test("database draft creates, replays, rejects conflicts and rolls back", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
    `);
    const foundation = await readFile(new URL("../../supabase/migrations/20261126093555_phase0_foundation.sql", import.meta.url), "utf8");
    const draft = await readFile(new URL("../../docs/drafts/task_creation_transaction.sql", import.meta.url), "utf8");
    const checks = await readFile(new URL("../security/task_creation_checks.sql", import.meta.url), "utf8");
    await db.exec(foundation);
    // Supabase supplies service_role table grants through project default privileges.
    await db.exec("grant usage on schema public to service_role; grant all on all tables in schema public to service_role;");
    await db.exec(`begin;\n${draft}\n${checks}\nrollback;`);
    const result = await db.query("select count(*)::int as count from public.tasks");
    assert.equal(result.rows[0].count, 0);
    const functionResult = await db.query("select count(*)::int as count from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='create_task_transaction'");
    assert.equal(functionResult.rows[0].count, 0);
  } finally {
    await db.close();
  }
});
