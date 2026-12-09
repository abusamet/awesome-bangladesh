-- ─────────────────────────────────────────────────────────────────────────────
-- 0002 · Profiles, app roles and privilege helpers
-- One profile per Supabase auth user. App roles are separate from Postgres
-- roles: `member` (default), `moderator` (reviews lost & found, wall, community)
-- and `admin` (everything, including NGOAB verification of charity campaigns).
-- ─────────────────────────────────────────────────────────────────────────────

create type public.app_role as enum ('member', 'moderator', 'admin');

create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  display_name      text check (char_length(display_name) between 2 and 60),
  preferred_locale  text not null default 'bn' check (preferred_locale in ('bn', 'en')),
  home_district_id  smallint,                       -- FK added in 0003 once districts exist
  role              public.app_role not null default 'member',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- SECURITY DEFINER so policies can ask "is the caller staff?" without
-- recursing into the profiles RLS policies.
create or replace function public.current_app_role()
returns public.app_role
language sql stable security definer
set search_path = ''
as $$ select coalesce((select role from public.profiles where id = auth.uid()), 'member'::public.app_role) $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select public.current_app_role() = 'admin' $$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$ select public.current_app_role() in ('admin', 'moderator') $$;

-- True for server-side callers (service_role key, migrations, SQL editor).
-- Used by guard triggers so webhooks and admin scripts can set protected
-- columns that end users must not touch.
-- Only call this from SECURITY INVOKER code: inside a SECURITY DEFINER
-- function current_user is the function owner, which would always pass.
create or replace function public.is_privileged()
returns boolean
language sql stable
set search_path = ''
as $$ select current_user in ('service_role', 'postgres', 'supabase_admin') or public.is_admin() $$;

-- Create a profile automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, preferred_locale)
  values (
    new.id,
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 60), ''),
    case when new.raw_user_meta_data ->> 'locale' = 'en' then 'en' else 'bn' end
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Users may not promote themselves.
create or replace function public.guard_profile_role()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and not public.is_privileged() then
    raise exception 'only admins can change roles' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard_role before update on public.profiles
  for each row execute function public.guard_profile_role();

alter table public.profiles enable row level security;

create policy "profiles: read own or staff"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());

create policy "profiles: update own"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "profiles: admin manages all"
  on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
