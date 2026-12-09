-- ─────────────────────────────────────────────────────────────────────────────
-- 0010 · Encyclopedia cache and neutral civic reference
--
-- wiki_politics_cache holds Wikipedia/Wikidata content (EN + BN) for the
-- Encyclopedia Hub and the Politics & Governance module. Content is stored as
-- fetched, with its revision id, source URL and licence (CC BY-SA 4.0), so the
-- app always shows where a statement comes from.
--
-- Neutrality rules enforced in data, not just in copy:
--   * the cache stores sourced text only; there are no columns for ratings,
--     endorsements, "performance scores" or party colours;
--   * politics topics carry a neutrality_status, and the public view hides
--     anything a moderator has flagged until it is reviewed;
--   * parliament_constituencies is geography only (seat number, name, area).
--     Who holds a seat comes from the cited cache, never from our own copy.
-- ─────────────────────────────────────────────────────────────────────────────

create type public.wiki_source       as enum ('wikipedia', 'wikidata');
create type public.wiki_topic        as enum (
  'constitution', 'parliament', 'constituency', 'ministry', 'election', 'citizen_rights',
  'liberation_war', 'ancient_bengal', 'history', 'geography', 'river', 'literature',
  'arts', 'music', 'sports', 'food', 'person', 'place', 'other'
);
create type public.neutrality_status as enum ('auto', 'reviewed', 'flagged');

create table public.wiki_politics_cache (
  id                 uuid primary key default gen_random_uuid(),
  source             public.wiki_source not null default 'wikipedia',
  lang               text not null check (lang in ('en', 'bn')),
  page_title         text not null,
  wikidata_qid       text check (wikidata_qid is null or wikidata_qid ~ '^Q[0-9]+$'),
  topic              public.wiki_topic not null,
  is_politics        boolean generated always as (
                       topic in ('constitution', 'parliament', 'constituency', 'ministry', 'election', 'citizen_rights')
                     ) stored,
  title              text not null,
  description        text,
  extract            text,                          -- plain-text summary from the REST API
  content_html       text,                          -- sanitised (no scripts/iframes) before insert
  thumbnail_url      text,
  revision_id        bigint,
  source_url         text not null check (source_url ~ '^https://'),
  license            text not null default 'CC BY-SA 4.0',
  citations          jsonb not null default '[]'::jsonb check (jsonb_typeof(citations) = 'array'),
  district_id        smallint references public.districts (id),
  place_id           uuid references public.places (id),
  neutrality_status  public.neutrality_status not null default 'auto',
  neutrality_notes   text,
  fetched_at         timestamptz not null default now(),
  expires_at         timestamptz not null default now() + interval '7 days',
  search_text        text generated always as (public.search_norm(title || ' ' || coalesce(description, ''))) stored,
  unique (source, lang, page_title)
);
create index wiki_topic_idx     on public.wiki_politics_cache (topic, lang);
create index wiki_expires_idx   on public.wiki_politics_cache (expires_at);
create index wiki_search_trgm   on public.wiki_politics_cache using gin (search_text extensions.gin_trgm_ops);

create table public.parliament_constituencies (
  seat_number        smallint primary key check (seat_number between 1 and 300),
  name_en            text not null,                 -- e.g. "Panchagarh-1"
  name_bn            text not null,
  district_id        smallint not null references public.districts (id),
  upazilas           text[] not null default '{}',
  wikipedia_slug_en  text,
  wikipedia_slug_bn  text,
  updated_at         timestamptz not null default now()
);
create index constituencies_district_idx on public.parliament_constituencies (district_id);

alter table public.wiki_politics_cache        enable row level security;
alter table public.parliament_constituencies  enable row level security;

create policy "wiki: public read unflagged" on public.wiki_politics_cache
  for select to anon, authenticated using (neutrality_status <> 'flagged' or public.is_staff());
create policy "wiki: staff write" on public.wiki_politics_cache
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "constituencies: public read" on public.parliament_constituencies
  for select to anon, authenticated using (true);
create policy "constituencies: admin write" on public.parliament_constituencies
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
