-- ─────────────────────────────────────────────────────────────────────────────
-- 0009 · Smart Tour Planner
-- Itineraries belong to a user; they can be shared publicly by slug.
-- Budgets are stored in BDT with the USD rate used at planning time, so a
-- shared plan shows the same USD figure its author saw.
-- ─────────────────────────────────────────────────────────────────────────────

create type public.travel_tier    as enum ('backpacker', 'comfort', 'premium');
create type public.transport_mode as enum ('bus', 'train', 'launch', 'flight', 'car', 'cng', 'rickshaw', 'boat', 'walk', 'bike');

create table public.tour_itineraries (
  id                  uuid primary key default gen_random_uuid(),
  owner_id            uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title               text not null check (char_length(btrim(title)) between 3 and 120),
  start_date          date not null,
  end_date            date not null,
  day_count           int generated always as (end_date - start_date + 1) stored,
  season              public.bd_season generated always as (public.bd_travel_season(start_date)) stored,
  travelers           smallint not null default 1 check (travelers between 1 and 50),
  tier                public.travel_tier not null default 'comfort',
  origin_district_id  smallint references public.districts (id),
  is_foreign_visitor  boolean not null default false,       -- drives CHT permit alerts
  budget_bdt          numeric(12, 2) not null default 0 check (budget_bdt >= 0),
  usd_bdt_rate        numeric(10, 4) not null check (usd_bdt_rate > 0),
  budget_usd          numeric(12, 2) generated always as (round(budget_bdt / usd_bdt_rate, 2)) stored,
  permit_alerts       jsonb not null default '[]'::jsonb check (jsonb_typeof(permit_alerts) = 'array'),
  is_public           boolean not null default false,
  share_slug          text unique check (share_slug is null or share_slug ~ '^[a-z0-9-]{6,64}$'),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date < 30),
  check (not is_public or share_slug is not null)
);
create index itineraries_owner_idx on public.tour_itineraries (owner_id, start_date desc);
create trigger itineraries_updated_at before update on public.tour_itineraries
  for each row execute function public.set_updated_at();

create table public.tour_itinerary_stops (
  id              uuid primary key default gen_random_uuid(),
  itinerary_id    uuid not null references public.tour_itineraries (id) on delete cascade,
  day_number      smallint not null check (day_number between 1 and 30),
  position        smallint not null default 1 check (position between 1 and 50),
  place_id        uuid references public.places (id),
  district_id     smallint references public.districts (id),
  title           text not null check (char_length(btrim(title)) between 2 and 120),
  transport_mode  public.transport_mode,
  lodging_bdt     numeric(10, 2) not null default 0 check (lodging_bdt >= 0),
  food_bdt        numeric(10, 2) not null default 0 check (food_bdt >= 0),
  transport_bdt   numeric(10, 2) not null default 0 check (transport_bdt >= 0),
  activity_bdt    numeric(10, 2) not null default 0 check (activity_bdt >= 0),
  notes           text check (notes is null or char_length(notes) <= 1000),
  unique (itinerary_id, day_number, position),
  check (place_id is not null or district_id is not null)
);
create index stops_itinerary_idx on public.tour_itinerary_stops (itinerary_id, day_number, position);

-- Stops must fall inside the trip; the trip budget is the sum of its stops.
create or replace function public.stops_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  days int;
begin
  select day_count into days from public.tour_itineraries where id = new.itinerary_id;
  if new.day_number > days then
    raise exception 'day % is outside this % day trip', new.day_number, days using errcode = '22023';
  end if;
  if new.district_id is null and new.place_id is not null then
    select district_id into new.district_id from public.places where id = new.place_id;
  end if;
  return new;
end $$;
create trigger stops_guard before insert or update on public.tour_itinerary_stops
  for each row execute function public.stops_guard();

create or replace function public.itinerary_rollup()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  it uuid := coalesce(new.itinerary_id, old.itinerary_id);
begin
  update public.tour_itineraries t set
    budget_bdt = coalesce((select sum(lodging_bdt + food_bdt + transport_bdt + activity_bdt)
                             from public.tour_itinerary_stops s where s.itinerary_id = it), 0),
    permit_alerts = coalesce((
      select jsonb_agg(distinct jsonb_build_object('place', p.slug, 'en', p.permit_note_en, 'bn', p.permit_note_bn))
        from public.tour_itinerary_stops s join public.places p on p.id = s.place_id
       where s.itinerary_id = it and p.permit_required), '[]'::jsonb)
  where t.id = it;
  return null;
end $$;
create trigger stops_rollup after insert or update or delete on public.tour_itinerary_stops
  for each row execute function public.itinerary_rollup();

alter table public.tour_itineraries     enable row level security;
alter table public.tour_itinerary_stops enable row level security;

create policy "itineraries: owner or public" on public.tour_itineraries
  for select to anon, authenticated using (is_public or owner_id = auth.uid());
create policy "itineraries: owner writes" on public.tour_itineraries
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "stops: follow itinerary visibility" on public.tour_itinerary_stops
  for select to anon, authenticated
  using (exists (select 1 from public.tour_itineraries t where t.id = itinerary_id and (t.is_public or t.owner_id = auth.uid())));
create policy "stops: owner writes" on public.tour_itinerary_stops
  for all to authenticated
  using (exists (select 1 from public.tour_itineraries t where t.id = itinerary_id and t.owner_id = auth.uid()))
  with check (exists (select 1 from public.tour_itineraries t where t.id = itinerary_id and t.owner_id = auth.uid()));
