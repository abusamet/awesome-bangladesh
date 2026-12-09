-- ─────────────────────────────────────────────────────────────────────────────
-- 0008 · Lost & Found board
--
-- Public row (lost_and_found_items): what, where (to ~1 km), when, status and
-- a masked phone like "+880 17•• ••• •89". Private row (lost_found_private):
-- the reporter's real phone/email, exact coordinates and, for NID/passport
-- reports, only the last 4 characters of the document number. Finders reach
-- the reporter through contact_relay_requests, never directly.
--
-- Missing-person and identity-document posts start in 'pending_review' and
-- go live only after a moderator approves them.
-- ─────────────────────────────────────────────────────────────────────────────

create type public.lf_kind     as enum ('lost', 'found');
create type public.lf_category as enum (
  'missing_person', 'nid_card', 'passport', 'document', 'phone', 'wallet',
  'bag', 'jewellery', 'vehicle', 'pet', 'other'
);
create type public.lf_status   as enum ('pending_review', 'open', 'reunited', 'closed', 'rejected');

create table public.lost_and_found_items (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind             public.lf_kind not null,
  category         public.lf_category not null,
  title            text not null check (char_length(btrim(title)) between 4 and 120),
  description      text not null check (char_length(description) between 10 and 2000),
  locale           text not null default 'bn' check (locale in ('bn', 'en')),
  district_id      smallint not null references public.districts (id),
  upazila          text check (upazila is null or char_length(upazila) <= 80),
  area_text        text check (area_text is null or char_length(area_text) <= 120),  -- "near Sadarghat launch terminal"
  occurred_on      date not null check (occurred_on <= current_date and occurred_on > date '2000-01-01'),
  -- Public location is rounded to 2 decimals (~1.1 km). Set by trigger from the private exact point.
  approx_lat       numeric(5, 2) check (approx_lat between 20 and 27),
  approx_lng       numeric(5, 2) check (approx_lng between 88 and 93),
  approx_location  extensions.geography(point, 4326)
                   generated always as (case when approx_lat is null then null
                     else extensions.st_setsrid(extensions.st_makepoint(approx_lng::float8, approx_lat::float8), 4326)::extensions.geography end) stored,
  photo_path       text,                         -- storage: lost-found/<reporter_id>/<file>
  contact_masked   text,                         -- set by trigger, never by the client
  status           public.lf_status not null default 'open',
  moderated_by     uuid references auth.users (id),
  moderated_at     timestamptz,
  reunited_at      timestamptz,
  expires_at       timestamptz not null default now() + interval '90 days',
  search_text      text generated always as (public.search_norm(title || ' ' || description || ' ' || coalesce(area_text, ''))) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check ((status = 'reunited') = (reunited_at is not null)),
  check (category <> 'missing_person' or kind = 'lost')
);
create index lf_board_idx     on public.lost_and_found_items (district_id, created_at desc) where status = 'open';
create index lf_category_idx  on public.lost_and_found_items (category, status);
create index lf_location_gix  on public.lost_and_found_items using gist (approx_location);
create index lf_search_trgm   on public.lost_and_found_items using gin (search_text extensions.gin_trgm_ops);
create trigger lf_updated_at before update on public.lost_and_found_items
  for each row execute function public.set_updated_at();

create table public.lost_found_private (
  item_id              uuid primary key references public.lost_and_found_items (id) on delete cascade,
  reporter_phone_e164  text check (reporter_phone_e164 is null or reporter_phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  reporter_email       extensions.citext,
  exact_lat            numeric(9, 6) check (exact_lat between 20 and 27),
  exact_lng            numeric(9, 6) check (exact_lng between 88 and 93),
  document_last4       text check (document_last4 is null or document_last4 ~ '^[0-9A-Z]{4}$'),
  private_notes        text check (private_notes is null or char_length(private_notes) <= 1000),
  updated_at           timestamptz not null default now(),
  check (reporter_phone_e164 is not null or reporter_email is not null),
  check ((exact_lat is null) = (exact_lng is null))
);
create trigger lf_private_updated_at before update on public.lost_found_private
  for each row execute function public.set_updated_at();

-- Moderation workflow and protected columns.
create or replace function public.lf_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.is_privileged() or public.is_staff() then
    if tg_op = 'UPDATE' and new.status is distinct from old.status and old.status = 'pending_review' then
      new.moderated_by := auth.uid();
      new.moderated_at := now();
    end if;
  elsif tg_op = 'INSERT' then
    new.contact_masked := null; new.approx_lat := null; new.approx_lng := null;
    new.moderated_by := null; new.moderated_at := null; new.reunited_at := null;
    new.status := case when new.category in ('missing_person', 'nid_card', 'passport') then 'pending_review' else 'open' end;
  else
    new.reporter_id    := old.reporter_id;
    new.contact_masked := old.contact_masked;
    new.approx_lat     := old.approx_lat;
    new.approx_lng     := old.approx_lng;
    new.moderated_by   := old.moderated_by;
    new.moderated_at   := old.moderated_at;
    -- Reporters may only move an open post to reunited/closed (or reopen a closed one).
    if new.status is distinct from old.status
       and not (old.status = 'open' and new.status in ('reunited', 'closed'))
       and not (old.status = 'closed' and new.status = 'open') then
      raise exception 'status % → % needs a moderator', old.status, new.status using errcode = '42501';
    end if;
    -- Editing the substance of a reviewed post sends it back to review.
    if old.status <> 'pending_review' and new.category in ('missing_person', 'nid_card', 'passport')
       and (new.title <> old.title or new.description <> old.description or new.photo_path is distinct from old.photo_path) then
      new.status := 'pending_review';
    end if;
  end if;
  if new.status = 'reunited' and new.reunited_at is null then new.reunited_at := now(); end if;
  if new.status <> 'reunited' then new.reunited_at := null; end if;
  return new;
end $$;
create trigger lf_guard before insert or update on public.lost_and_found_items
  for each row execute function public.lf_guard();

-- Derive the public, privacy-safe fields from the private row.
create or replace function public.lf_private_sync()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.lost_and_found_items i set
    contact_masked = coalesce(public.mask_phone(new.reporter_phone_e164),
                              case when new.reporter_email is not null
                                   then left(new.reporter_email::text, 1) || '•••@' || split_part(new.reporter_email::text, '@', 2) end),
    approx_lat = round(new.exact_lat, 2),
    approx_lng = round(new.exact_lng, 2)
  where i.id = new.item_id;
  return null;
end $$;
create trigger lf_private_sync after insert or update on public.lost_found_private
  for each row execute function public.lf_private_sync();

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table public.lost_and_found_items enable row level security;
alter table public.lost_found_private   enable row level security;

create policy "lf: public read live posts" on public.lost_and_found_items
  for select to anon, authenticated
  using (status in ('open', 'reunited') or reporter_id = auth.uid() or public.is_staff());
create policy "lf: signed-in users report" on public.lost_and_found_items
  for insert to authenticated with check (reporter_id = auth.uid());
create policy "lf: reporter updates" on public.lost_and_found_items
  for update to authenticated using (reporter_id = auth.uid()) with check (reporter_id = auth.uid());
create policy "lf: reporter deletes" on public.lost_and_found_items
  for delete to authenticated using (reporter_id = auth.uid());
create policy "lf: staff moderate" on public.lost_and_found_items
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "lf private: reporter or staff" on public.lost_found_private
  for all to authenticated
  using (public.is_staff() or exists (select 1 from public.lost_and_found_items i where i.id = item_id and i.reporter_id = auth.uid()))
  with check (public.is_staff() or exists (select 1 from public.lost_and_found_items i where i.id = item_id and i.reporter_id = auth.uid()));

-- Board query with radius search (km) around a point.
create or replace function public.search_lost_found(
  q            text default null,
  p_kind       public.lf_kind default null,
  p_category   public.lf_category default null,
  p_district   text default null,
  p_lat        double precision default null,
  p_lng        double precision default null,
  p_radius_km  double precision default 25,
  p_status     public.lf_status default 'open',
  p_limit      int default 30,
  p_offset     int default 0
)
returns setof public.lost_and_found_items
language sql stable
set search_path = ''
as $$
  select i.*
  from public.lost_and_found_items i
  left join public.districts d on d.id = i.district_id
  where i.status = coalesce(p_status, i.status)
    and (p_kind is null or i.kind = p_kind)
    and (p_category is null or i.category = p_category)
    and (p_district is null or d.slug = p_district)
    and (p_lat is null or p_lng is null or extensions.st_dwithin(
           i.approx_location,
           extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
           least(p_radius_km, 500) * 1000))
    and (nullif(btrim(q), '') is null
         or i.search_text operator(extensions.%>) public.search_norm(q)
         or i.search_text like '%' || public.search_norm(q) || '%')
  order by i.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
$$;
-- SECURITY INVOKER on purpose: RLS above still decides which rows come back.
grant execute on function public.search_lost_found(text, public.lf_kind, public.lf_category, text, double precision, double precision, double precision, public.lf_status, int, int) to anon, authenticated;
