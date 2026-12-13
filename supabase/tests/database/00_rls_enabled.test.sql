-- Release gate from docs/SECURITY.md: every table exposed through the API must have
-- Row Level Security enabled. This fails as soon as a migration adds a public table
-- without it. It does not check that the policies are correct; each feature adds
-- its own multi-user tests for that.
begin;
select plan(1);

select is(
  (
    select coalesce(string_agg(tablename, ', ' order by tablename), '')
    from pg_tables
    where schemaname = 'public' and not rowsecurity
  ),
  '',
  'no public table has Row Level Security disabled'
);

select * from finish();
rollback;
