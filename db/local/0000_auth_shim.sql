-- LOCAL AND TEST ONLY. Never applied to Supabase.
-- Recreates the small part of Supabase that our migrations rely on, so the
-- exact same migrations run inside PGlite (an in-process Postgres):
--   roles anon / authenticated / service_role, auth.users, auth.uid().
-- Also holds the development one-time-code table used instead of real email.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end;
$$;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated;

create table if not exists auth.users (
  id         uuid primary key default gen_random_uuid(),
  email      text unique,
  email_confirmed_at timestamptz default now(),
  banned_until timestamptz,
  phone      text,
  created_at timestamptz not null default now()
);

-- Same behaviour as Supabase: the user id comes from the request's JWT claims.
create or replace function auth.uid()
returns uuid language sql stable as $$
  select nullif(
    coalesce(
      nullif(current_setting('request.jwt.claim.sub', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    ), '')::uuid;
$$;
grant execute on function auth.uid() to anon, authenticated;

create schema if not exists private;

-- Development login codes (hashed). The real app uses Supabase Auth instead.
create table if not exists private.dev_otp (
  email      text primary key,
  code_hash  text not null,
  attempts   integer not null default 0,
  expires_at timestamptz not null
);
