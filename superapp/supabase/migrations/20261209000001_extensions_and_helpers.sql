-- ─────────────────────────────────────────────────────────────────────────────
-- Awesome Bangladesh · 0001 · Extensions and shared helpers
-- Target: Supabase (PostgreSQL 15+) with PostGIS. Extensions live in the
-- `extensions` schema, as Supabase expects.
-- ─────────────────────────────────────────────────────────────────────────────

create schema if not exists extensions;

create extension if not exists pgcrypto  with schema extensions;  -- gen_random_bytes
create extension if not exists citext    with schema extensions;  -- case-insensitive email
create extension if not exists pg_trgm   with schema extensions;  -- bilingual fuzzy search
create extension if not exists unaccent  with schema extensions;  -- "Cox’s" ≈ "Coxs"
create extension if not exists postgis   with schema extensions;  -- geography points + radius search

-- unaccent() is only STABLE, so it cannot be used in generated columns or
-- index expressions. Pinning the dictionary makes this wrapper safe to mark
-- IMMUTABLE (the documented pattern for unaccent in indexes).
create or replace function public.f_unaccent(text)
returns text
language sql immutable parallel safe strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

-- Normalises bilingual text for trigram search: lower-case, accent-free,
-- curly apostrophes folded, whitespace collapsed. Bangla script passes through
-- untouched (it has no case and unaccent leaves it alone).
create or replace function public.search_norm(text)
returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(
           translate(lower(public.f_unaccent(coalesce($1, ''))), '’‘`', ''''''''),
           '\s+', ' ', 'g'))
$$;

-- array_to_string() is STABLE in core; for text[] it is in practice immutable.
create or replace function public.join_words(text[])
returns text
language sql immutable parallel safe
set search_path = ''
as $$ select coalesce(array_to_string($1, ' '), '') $$;

-- Generic updated_at trigger.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Bangladesh travel seasons used by the tour planner and place metadata.
--   winter  Nov–Feb  (peak, dry, cool)
--   summer  Mar–May  (hot, pre-monsoon storms)
--   monsoon Jun–Oct  (rain, lush, haors and waterfalls at their best)
create type public.bd_season as enum ('winter', 'summer', 'monsoon');

create or replace function public.bd_travel_season(d date)
returns public.bd_season
language sql immutable parallel safe
set search_path = ''
as $$
  select case
    when extract(month from d) in (11, 12, 1, 2) then 'winter'::public.bd_season
    when extract(month from d) in (3, 4, 5)       then 'summer'::public.bd_season
    else 'monsoon'::public.bd_season
  end
$$;

-- Masks a phone number for public display: +8801712345689 → +880 17•• ••• •89
create or replace function public.mask_phone(p text)
returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select case
    when p is null or length(regexp_replace(p, '\D', '', 'g')) < 6 then null
    else (
      with digits as (select regexp_replace(p, '\D', '', 'g') as x)
      select case when left(x, 3) = '880'
                  then '+880 ' || substr(x, 4, 2) || '•• ••• •' || right(x, 2)
                  else '+' || left(x, 2) || ' •••• ••' || right(x, 2) end
      from digits)
  end
$$;
