-- ─────────────────────────────────────────────────────────────────────────────
-- 0004 · Media assets
-- Every image the app shows is a row here: where it came from, who made it,
-- its licence, its optimised WebP/AVIF copies in storage and a BlurHash for
-- the loading state. Rows are written by scripts/seed-media.ts (service role)
-- and by staff; user uploads (avatars, cards, lost & found) live in their own
-- tables and buckets.
-- ─────────────────────────────────────────────────────────────────────────────

create type public.media_provider as enum ('wikimedia_commons', 'wikipedia', 'unsplash', 'pexels', 'staff_upload');
create type public.media_status   as enum ('active', 'hidden', 'takedown');

create table public.media_assets (
  id                   uuid primary key default gen_random_uuid(),

  -- What the image depicts (at most one; none = generic brand/hero imagery).
  division_id          smallint references public.divisions (id) on delete cascade,
  district_id          smallint references public.districts (id) on delete cascade,
  place_id             uuid     references public.places (id)    on delete cascade,

  -- Where it came from.
  provider             public.media_provider not null,
  provider_asset_id    text not null,                  -- Commons file title, Unsplash/Pexels photo id
  source_page_url      text not null check (source_page_url ~ '^https://'),
  original_url         text not null check (original_url ~ '^https://'),
  original_width       int  not null check (original_width > 0),
  original_height      int  not null check (original_height > 0),
  original_mime        text,
  sha256               text check (sha256 ~ '^[0-9a-f]{64}$'),

  -- Optimised copies in Supabase Storage / Cloudflare R2.
  storage_bucket       text not null default 'media',
  webp_path            text,
  avif_path            text,
  webp_url             text,
  avif_url             text,
  output_width         int,
  output_height        int,
  variants             jsonb not null default '[]'::jsonb,  -- [{width, webp_path, avif_path}]
  blurhash             text check (blurhash is null or char_length(blurhash) between 6 and 100),
  dominant_color       text check (dominant_color is null or dominant_color ~ '^#[0-9a-f]{6}$'),

  -- Accessibility and credit.
  alt_en               text not null,
  alt_bn               text not null,
  caption_en           text,
  caption_bn           text,
  photographer_name    text,
  photographer_url     text,
  license_code         text not null,                  -- e.g. CC-BY-SA-4.0, CC0-1.0, PD, UNSPLASH, PEXELS
  license_name         text not null,
  license_url          text,
  requires_attribution boolean not null default true,
  attribution_text     text,                           -- ready-to-render credit line

  is_primary           boolean not null default false,
  sort_order           smallint not null default 100,
  status               public.media_status not null default 'active',
  fetched_at           timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint media_one_subject check (num_nonnulls(division_id, district_id, place_id) <= 1),
  -- Quality bar: hydrated imagery must be at least 1600px on the long edge.
  constraint media_min_resolution check (provider = 'staff_upload' or greatest(original_width, original_height) >= 1600),
  -- Re-hosted copy (Commons, Wikipedia, Pexels) or provider CDN URL (Unsplash requires hotlinking).
  constraint media_has_copy check (status <> 'active' or webp_url is not null),
  constraint media_attribution check (not requires_attribution or attribution_text is not null),
  constraint media_variants_array check (jsonb_typeof(variants) = 'array')
);

-- Same source image may illustrate several subjects, but only once per subject.
create unique index media_assets_dedupe on public.media_assets
  (provider, provider_asset_id, coalesce(place_id::text, 'd' || district_id::text, 'v' || division_id::text, 'none'));
-- One primary (hero) image per subject.
create unique index media_primary_division on public.media_assets (division_id) where is_primary and division_id is not null and status = 'active';
create unique index media_primary_district on public.media_assets (district_id) where is_primary and district_id is not null and status = 'active';
create unique index media_primary_place    on public.media_assets (place_id)    where is_primary and place_id    is not null and status = 'active';
create index media_assets_district_idx on public.media_assets (district_id) where district_id is not null;
create index media_assets_place_idx    on public.media_assets (place_id)    where place_id is not null;

create trigger media_assets_updated_at before update on public.media_assets
  for each row execute function public.set_updated_at();

alter table public.media_assets enable row level security;

create policy "media: public read active" on public.media_assets
  for select to anon, authenticated using (status = 'active' or public.is_staff());
create policy "media: staff write" on public.media_assets
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
