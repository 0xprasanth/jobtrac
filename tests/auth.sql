-- Disposable PostgreSQL only. Supabase supplies these objects in a real project.
create role anon;
create role supabase_auth_admin;
create role service_role;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email text, deleted_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
-- Simulate projects that grant Data API access to new tables by default.
alter default privileges in schema public grant all on tables to anon, authenticated;
