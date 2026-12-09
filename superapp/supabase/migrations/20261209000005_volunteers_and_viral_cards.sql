-- ─────────────────────────────────────────────────────────────────────────────
-- 0005 · Volunteer network, Viral Photo Card Studio and social trend events
--
-- Privacy model
--   volunteers           public-safe profile (display name, area, squad, pledge).
--                        Never queried directly by the public: the Volunteer
--                        Wall goes through search_volunteer_wall(), which only
--                        returns verified, opted-in rows and no user ids.
--   volunteer_contacts   legal name, phone, email. Owner and staff only.
--   volunteer_photo_cards  generated PNG cards + share counters.
--   social_trend_events  append-only analytics; anyone may insert a whitelisted
--                        event, nobody but staff may read raw rows. Public
--                        numbers come from get_trend_stats().
-- ─────────────────────────────────────────────────────────────────────────────

create type public.volunteer_scope     as enum ('domestic', 'abroad');
create type public.squad_role          as enum (
  'district_ambassador', 'diaspora_champion', 'heritage_guardian',
  'emergency_flood_relief', 'blood_hero', 'eco_tourism_guide'
);
create type public.blood_group         as enum ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-');
create type public.verification_status as enum ('pending', 'verified', 'rejected', 'suspended');
create type public.card_template       as enum ('emerald_pride', 'crimson_viral', 'golden_bengal', 'global_bridge');
create type public.card_format         as enum ('post_1x1', 'story_9x16');
create type public.trend_event_type    as enum (
  'registration_completed', 'card_generated', 'card_downloaded', 'caption_copied',
  'share_facebook', 'share_x', 'share_whatsapp', 'share_native', 'wall_viewed', 'referral_landed'
);

-- Member IDs look like ABD-2026-7KQ4XM: year of joining + 6 characters from an
-- alphabet without look-alikes (no 0/O, 1/I/L). Random, not sequential, so
-- IDs cannot be enumerated to estimate growth or scrape the wall.
create or replace function public.generate_member_id()
returns text
language plpgsql volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(6);
  suffix text := '';
begin
  for i in 0..5 loop
    suffix := suffix || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return 'ABD-' || to_char(now() at time zone 'Asia/Dhaka', 'YYYY') || '-' || suffix;
end $$;

-- Hashtags: '#' + 2–50 letters, digits, underscores or Bangla characters; at most 15.
create or replace function public.valid_hashtags(tags text[])
returns boolean
language sql immutable parallel safe
set search_path = ''
as $$
  select cardinality(coalesce(tags, '{}')) <= 15
     and not exists (select 1 from unnest(coalesce(tags, '{}')) t
                     where t !~ ('^#[[:alnum:]_' || chr(2432) || '-' || chr(2559) || ']{2,50}$'))
$$;

create table public.volunteers (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null unique references auth.users (id) on delete cascade,
  member_id            text not null unique check (member_id ~ '^ABD-[0-9]{4}-[A-Z0-9]{6}$'),
  display_name         text not null check (char_length(btrim(display_name)) between 2 and 60),
  display_name_bn      text check (display_name_bn is null or char_length(btrim(display_name_bn)) between 2 and 60),
  scope                public.volunteer_scope not null,

  -- Inside Bangladesh: 8 divisions → 64 districts cascade (+ optional upazila).
  division_id          smallint references public.divisions (id),
  district_id          smallint,
  upazila              text check (upazila is null or char_length(upazila) <= 80),

  -- Abroad / diaspora: ISO 3166-1 alpha-2 country + city, optional home district.
  country_code         char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  city                 text check (city is null or char_length(btrim(city)) between 1 and 80),
  home_district_id     smallint references public.districts (id),

  squad_role           public.squad_role not null,
  blood_group          public.blood_group,
  pledge               text check (pledge is null or char_length(pledge) <= 280),
  avatar_path          text,                     -- storage: avatars/<user_id>/<file>
  preferred_locale     text not null default 'bn' check (preferred_locale in ('bn', 'en')),
  show_on_wall         boolean not null default true,
  referred_by          text references public.volunteers (member_id) on update cascade on delete set null,

  status               public.verification_status not null default 'pending',
  verified_at          timestamptz,
  verified_by          uuid references auth.users (id),

  search_text          text generated always as (
                         public.search_norm(display_name || ' ' || coalesce(display_name_bn, '') || ' ' || member_id || ' ' || coalesce(city, '') || ' ' || coalesce(upazila, ''))
                       ) stored,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint volunteers_district_in_division foreign key (district_id, division_id)
    references public.districts (id, division_id),
  constraint volunteers_scope_location check (
    (scope = 'domestic' and division_id is not null and district_id is not null
                        and country_code is null and city is null and home_district_id is null)
    or
    (scope = 'abroad'   and country_code is not null and country_code <> 'BD' and city is not null
                        and division_id is null and district_id is null and upazila is null)
  ),
  -- Diaspora Champion is an abroad role; District Ambassador is a domestic one.
  constraint volunteers_role_scope check (
    (squad_role <> 'diaspora_champion'   or scope = 'abroad') and
    (squad_role <> 'district_ambassador' or scope = 'domestic')
  ),
  constraint volunteers_blood_hero_group check (squad_role <> 'blood_hero' or blood_group is not null),
  constraint volunteers_verified_stamp check ((status = 'verified') = (verified_at is not null))
);

create index volunteers_district_idx on public.volunteers (district_id) where district_id is not null;
create index volunteers_country_idx  on public.volunteers (country_code) where country_code is not null;
create index volunteers_wall_idx     on public.volunteers (verified_at desc) where status = 'verified' and show_on_wall;
create index volunteers_search_trgm  on public.volunteers using gin (search_text extensions.gin_trgm_ops);

create trigger volunteers_updated_at before update on public.volunteers
  for each row execute function public.set_updated_at();

-- Assign the member id and stop end users from editing protected columns.
create or replace function public.volunteers_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  candidate text;
begin
  if tg_op = 'INSERT' then
    if new.member_id is null or not public.is_privileged() then
      loop
        candidate := public.generate_member_id();
        exit when not exists (select 1 from public.volunteers where member_id = candidate);
      end loop;
      new.member_id := candidate;
    end if;
    if not public.is_privileged() then
      new.status := 'pending';
      new.verified_at := null;
      new.verified_by := null;
    end if;
  else
    if not public.is_privileged() then
      new.member_id   := old.member_id;
      new.user_id     := old.user_id;
      new.referred_by := old.referred_by;
      new.status      := old.status;
      new.verified_at := old.verified_at;
      new.verified_by := old.verified_by;
    end if;
  end if;
  if new.status = 'verified' and new.verified_at is null then
    new.verified_at := now();
  elsif new.status <> 'verified' then
    new.verified_at := null;
  end if;
  return new;
end $$;

create trigger volunteers_guard before insert or update on public.volunteers
  for each row execute function public.volunteers_guard();

-- Private contact details, one row per volunteer.
create table public.volunteer_contacts (
  volunteer_id     uuid primary key references public.volunteers (id) on delete cascade,
  full_name        text not null check (char_length(btrim(full_name)) between 2 and 120),
  phone_e164       text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_e164    text check (whatsapp_e164 is null or whatsapp_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  email            extensions.citext check (email is null or email operator(extensions.~) '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  consent_contact  boolean not null default false,  -- may coordinators contact me for drives?
  consent_at       timestamptz,
  updated_at       timestamptz not null default now(),
  check (phone_e164 is not null or email is not null)
);
create trigger volunteer_contacts_updated_at before update on public.volunteer_contacts
  for each row execute function public.set_updated_at();

-- Generated photo cards.
create table public.volunteer_photo_cards (
  id                 uuid primary key default gen_random_uuid(),
  volunteer_id       uuid not null references public.volunteers (id) on delete cascade,
  template           public.card_template not null,
  format             public.card_format not null,
  width              int not null,
  height             int not null,
  locale             text not null default 'bn' check (locale in ('bn', 'en')),
  storage_path       text not null,               -- photo-cards/<user_id>/<card_id>.png
  public_url         text,
  caption            text not null check (char_length(caption) <= 2200),
  hashtags           text[] not null default array['#AwesomeBangladesh', '#AmiBangladesh'],
  pledge_snapshot    text,
  download_count     int not null default 0,
  caption_copy_count int not null default 0,
  share_facebook     int not null default 0,
  share_x            int not null default 0,
  share_whatsapp     int not null default 0,
  share_native       int not null default 0,
  created_at         timestamptz not null default now(),
  constraint cards_dimensions check (
    (format = 'post_1x1'   and width = 1080 and height = 1080) or
    (format = 'story_9x16' and width = 1080 and height = 1920)
  ),
  constraint cards_hashtags_shape check (cardinality(hashtags) >= 1 and public.valid_hashtags(hashtags))
);
create index cards_volunteer_idx on public.volunteer_photo_cards (volunteer_id, created_at desc);
create index cards_created_idx   on public.volunteer_photo_cards (created_at desc);

-- Append-only social analytics.
create table public.social_trend_events (
  id                 bigint generated always as identity primary key,
  event_type         public.trend_event_type not null,
  card_id            uuid references public.volunteer_photo_cards (id) on delete set null,
  volunteer_id       uuid references public.volunteers (id) on delete set null,
  hashtags           text[] not null default '{}',
  referrer_member_id text check (referrer_member_id is null or referrer_member_id ~ '^ABD-[0-9]{4}-[A-Z0-9]{6}$'),
  district_id        smallint references public.districts (id),
  country_code       char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  anon_session_id    uuid,                         -- random per-browser id, not a user id
  created_at         timestamptz not null default now(),
  check (public.valid_hashtags(hashtags))
);
create index trend_events_created_idx on public.social_trend_events (created_at desc);
create index trend_events_type_idx    on public.social_trend_events (event_type, created_at desc);
create index trend_events_card_idx    on public.social_trend_events (card_id) where card_id is not null;
create index trend_events_tags_gin    on public.social_trend_events using gin (hashtags);

-- Clients cannot back-date events or credit them to another card's owner
-- beyond what the card itself says.
create or replace function public.trend_events_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not public.is_privileged() then
    new.created_at := now();
    new.volunteer_id := null;     -- derived from the card, never trusted from the client
  end if;
  if new.card_id is not null then
    select c.volunteer_id into new.volunteer_id from public.volunteer_photo_cards c where c.id = new.card_id;
  end if;
  return new;
end $$;

-- Roll events up into the per-card counters shown in the studio.
create or replace function public.trend_events_after_insert()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.card_id is null then
    return null;
  end if;
  update public.volunteer_photo_cards c set
    download_count     = c.download_count     + (new.event_type = 'card_downloaded')::int,
    caption_copy_count = c.caption_copy_count + (new.event_type = 'caption_copied')::int,
    share_facebook     = c.share_facebook     + (new.event_type = 'share_facebook')::int,
    share_x            = c.share_x            + (new.event_type = 'share_x')::int,
    share_whatsapp     = c.share_whatsapp     + (new.event_type = 'share_whatsapp')::int,
    share_native       = c.share_native       + (new.event_type = 'share_native')::int
  where c.id = new.card_id;
  return null;
end $$;

create trigger trend_events_before_insert before insert on public.social_trend_events
  for each row execute function public.trend_events_before_insert();
create trigger trend_events_after_insert after insert on public.social_trend_events
  for each row execute function public.trend_events_after_insert();

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table public.volunteers            enable row level security;
alter table public.volunteer_contacts    enable row level security;
alter table public.volunteer_photo_cards enable row level security;
alter table public.social_trend_events   enable row level security;

create policy "volunteers: read own or staff" on public.volunteers
  for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "volunteers: register self" on public.volunteers
  for insert to authenticated with check (user_id = auth.uid());
create policy "volunteers: update own" on public.volunteers
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "volunteers: delete own" on public.volunteers
  for delete to authenticated using (user_id = auth.uid());
create policy "volunteers: staff manage" on public.volunteers
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "volunteer_contacts: owner or staff" on public.volunteer_contacts
  for all to authenticated
  using (public.is_staff() or exists (select 1 from public.volunteers v where v.id = volunteer_id and v.user_id = auth.uid()))
  with check (public.is_staff() or exists (select 1 from public.volunteers v where v.id = volunteer_id and v.user_id = auth.uid()));

-- Cards are public once their owner is a verified, opted-in volunteer
-- (that is what makes shared links and the wall work).
-- SECURITY DEFINER: anon cannot read volunteers, but may ask "is this one public?".
create or replace function public.is_public_volunteer(p_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.volunteers v where v.id = p_id and v.status = 'verified' and v.show_on_wall) $$;

create policy "cards: public read for verified volunteers" on public.volunteer_photo_cards
  for select to anon, authenticated
  using (public.is_public_volunteer(volunteer_id));
create policy "cards: owner read" on public.volunteer_photo_cards
  for select to authenticated
  using (exists (select 1 from public.volunteers v where v.id = volunteer_id and v.user_id = auth.uid()));
create policy "cards: owner create" on public.volunteer_photo_cards
  for insert to authenticated
  with check (exists (select 1 from public.volunteers v where v.id = volunteer_id and v.user_id = auth.uid())
              and download_count = 0 and caption_copy_count = 0
              and share_facebook = 0 and share_x = 0 and share_whatsapp = 0 and share_native = 0);
create policy "cards: owner delete" on public.volunteer_photo_cards
  for delete to authenticated
  using (exists (select 1 from public.volunteers v where v.id = volunteer_id and v.user_id = auth.uid()));
create policy "cards: staff manage" on public.volunteer_photo_cards
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Anyone (including signed-out visitors who opened a shared card) may record
-- an event; nobody but staff can read raw rows. Rate limiting is done at the
-- API edge (Phase 3) — the table only accepts the whitelisted enum values.
create policy "trend events: anyone may record" on public.social_trend_events
  for insert to anon, authenticated with check (true);
create policy "trend events: staff read" on public.social_trend_events
  for select to authenticated using (public.is_staff());

-- ── Public read APIs (SECURITY DEFINER, return only public-safe columns) ────

create or replace function public.search_volunteer_wall(
  q              text default null,
  p_scope        public.volunteer_scope default null,
  p_division     text default null,          -- division slug
  p_district     text default null,          -- district slug
  p_country      text default null,          -- ISO alpha-2
  p_role         public.squad_role default null,
  p_limit        int default 24,
  p_offset       int default 0
)
returns table (
  member_id text, display_name text, display_name_bn text, scope public.volunteer_scope,
  division_slug text, division_name_en text, division_name_bn text,
  district_slug text, district_name_en text, district_name_bn text,
  country_code char(2), city text, squad_role public.squad_role, pledge text,
  avatar_path text, verified_at timestamptz, latest_card_url text, total_count bigint
)
language sql stable security definer
set search_path = ''
as $$
  with filtered as (
    select v.*, dv.slug as dv_slug, dv.name_en as dv_en, dv.name_bn as dv_bn,
           ds.slug as ds_slug, ds.name_en as ds_en, ds.name_bn as ds_bn
    from public.volunteers v
    left join public.divisions dv on dv.id = v.division_id
    left join public.districts ds on ds.id = v.district_id
    where v.status = 'verified' and v.show_on_wall
      and (p_scope    is null or v.scope = p_scope)
      and (p_division is null or dv.slug = p_division)
      and (p_district is null or ds.slug = p_district)
      and (p_country  is null or v.country_code = upper(p_country))
      and (p_role     is null or v.squad_role = p_role)
      and (nullif(btrim(q), '') is null
           or v.search_text operator(extensions.%>) public.search_norm(q)
           or v.search_text like '%' || public.search_norm(q) || '%')
  )
  select f.member_id, f.display_name, f.display_name_bn, f.scope,
         f.dv_slug, f.dv_en, f.dv_bn, f.ds_slug, f.ds_en, f.ds_bn,
         f.country_code, f.city, f.squad_role, f.pledge, f.avatar_path, f.verified_at,
         (select c.public_url from public.volunteer_photo_cards c
           where c.volunteer_id = f.id order by c.created_at desc limit 1),
         count(*) over ()
  from filtered f
  order by case when nullif(btrim(q), '') is null then 0
                else extensions.word_similarity(public.search_norm(q), f.search_text) end desc,
           f.verified_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;

-- Live trend counter for the home screen and the studio.
create or replace function public.get_trend_stats()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'volunteers_total',     (select count(*) from public.volunteers where status = 'verified'),
    'volunteers_domestic',  (select count(*) from public.volunteers where status = 'verified' and scope = 'domestic'),
    'volunteers_abroad',    (select count(*) from public.volunteers where status = 'verified' and scope = 'abroad'),
    'districts_covered',    (select count(distinct district_id) from public.volunteers where status = 'verified' and district_id is not null),
    'countries_covered',    (select count(distinct country_code) from public.volunteers where status = 'verified' and country_code is not null),
    'cards_last_24h',       (select count(*) from public.volunteer_photo_cards where created_at > now() - interval '24 hours'),
    'shares_last_24h',      (select count(*) from public.social_trend_events
                              where created_at > now() - interval '24 hours'
                                and event_type in ('share_facebook', 'share_x', 'share_whatsapp', 'share_native')),
    'top_hashtags_7d',      coalesce((select jsonb_agg(jsonb_build_object('tag', tag, 'count', n) order by n desc)
                              from (select lower(t) as tag, count(*) as n
                                    from public.social_trend_events e, unnest(e.hashtags) t
                                    where e.created_at > now() - interval '7 days'
                                    group by 1 order by 2 desc limit 10) s), '[]'::jsonb),
    'generated_at',         now()
  )
$$;

-- Leaderboard of districts and countries by verified volunteers.
create or replace function public.get_volunteer_leaderboard(p_limit int default 10)
returns table (kind text, key text, name_en text, name_bn text, volunteers bigint)
language sql stable security definer
set search_path = ''
as $$
  (select 'district', d.slug, d.name_en, d.name_bn, count(*)
     from public.volunteers v join public.districts d on d.id = v.district_id
    where v.status = 'verified' group by d.slug, d.name_en, d.name_bn
    order by 5 desc limit least(greatest(p_limit, 1), 64))
  union all
  (select 'country', v.country_code, v.country_code, v.country_code, count(*)
     from public.volunteers v
    where v.status = 'verified' and v.scope = 'abroad' group by v.country_code
    order by 5 desc limit least(greatest(p_limit, 1), 64))
$$;

grant execute on function public.search_volunteer_wall(text, public.volunteer_scope, text, text, text, public.squad_role, int, int) to anon, authenticated;
grant execute on function public.get_trend_stats() to anon, authenticated;
grant execute on function public.get_volunteer_leaderboard(int) to anon, authenticated;
