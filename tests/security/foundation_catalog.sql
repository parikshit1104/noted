-- Read-only catalog checks for the Phase 0 default-deny foundation.
-- All three booleans must be true. This does not replace role-based RLS tests.
with expected(name) as (
  values ('workspaces'), ('workspace_members'), ('projects'), ('project_members'),
         ('tasks'), ('task_operations'), ('task_activity'), ('task_outbox')
), actual as (
  select c.oid, c.relname, c.relrowsecurity
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  join expected e on e.name = c.relname
  where n.nspname = 'public' and c.relkind = 'r'
), roles(role_name) as (values ('anon'), ('authenticated'))
select
  (select count(*) = 8 and bool_and(relrowsecurity) from actual) as all_tables_have_rls,
  (select coalesce(bool_and(not has_table_privilege(r.role_name, a.oid, privilege.name)), false)
   from actual a cross join roles r
   cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) as privilege(name)) as clients_have_no_crud_grants,
  (select count(*) = 0 from pg_catalog.pg_policies p join expected e on e.name = p.tablename
   where p.schemaname = 'public') as no_policies_yet;
