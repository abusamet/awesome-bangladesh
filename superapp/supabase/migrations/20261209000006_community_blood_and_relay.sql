-- ─────────────────────────────────────────────────────────────────────────────
-- 0006 · Community hub, opt-in blood donor network, privacy-safe contact relay
--
-- Nobody's phone number or email is ever exposed to another user. When someone
-- wants to reach a blood donor or the reporter of a lost/found item, they file
-- a contact_relay_request. The owner sees it and decides whether to reply
-- (the app delivers the notification by SMS/email from the server side).
-- ─────────────────────────────────────────────────────────────────────────────

create type public.post_kind   as enum ('discussion', 'question', 'travel_buddy', 'event', 'local_alert');
create type public.post_status as enum ('published', 'hidden', 'removed');

create table public.community_posts (
  id               uuid primary key default gen_random_uuid(),
  author_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  district_id      smallint references public.districts (id),
  country_code     char(2) check (country_code is null or country_code ~ '^[A-Z]{2}$'),  -- diaspora feeds
  kind             public.post_kind not null,
  title            text not null check (char_length(btrim(title)) between 4 and 140),
  body             text not null check (char_length(body) between 1 and 5000),
  locale           text not null default 'bn' check (locale in ('bn', 'en')),
  event_starts_at  timestamptz,
  event_venue      text,
  travel_from      date,
  travel_to        date,
  status           public.post_status not null default 'published',
  reply_count      int not null default 0,
  search_text      text generated always as (public.search_norm(title || ' ' || body)) stored,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (kind <> 'event' or event_starts_at is not null),
  check (kind <> 'travel_buddy' or (travel_from is not null and travel_to is not null and travel_to >= travel_from)),
  check (district_id is not null or country_code is not null)
);
create index community_posts_feed_idx  on public.community_posts (district_id, created_at desc) where status = 'published';
create index community_posts_search    on public.community_posts using gin (search_text extensions.gin_trgm_ops);

create table public.community_replies (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.community_posts (id) on delete cascade,
  author_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 2000),
  status      public.post_status not null default 'published',
  created_at  timestamptz not null default now()
);
create index community_replies_post_idx on public.community_replies (post_id, created_at);

create trigger community_posts_updated_at before update on public.community_posts
  for each row execute function public.set_updated_at();

create or replace function public.community_reply_counter()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.community_posts p
     set reply_count = (select count(*) from public.community_replies r where r.post_id = p.id and r.status = 'published')
   where p.id = coalesce(new.post_id, old.post_id);
  return null;
end $$;
create trigger community_replies_count after insert or update or delete on public.community_replies
  for each row execute function public.community_reply_counter();

-- Moderation: authors can't un-hide what staff hid.
create or replace function public.guard_post_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not public.is_staff() then new.status := 'published'; end if;
  elsif new.status is distinct from old.status and not public.is_staff() then
    if not (old.status = 'published' and new.status = 'hidden') then  -- author may hide own post
      raise exception 'only moderators can change post status' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger community_posts_guard before insert or update on public.community_posts
  for each row execute function public.guard_post_status();

-- Blood donors (opt-in; independent of the volunteer programme).
create table public.blood_donors (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  display_name     text not null check (char_length(btrim(display_name)) between 2 and 60),
  blood_group      public.blood_group not null,
  district_id      smallint not null references public.districts (id),
  upazila          text check (upazila is null or char_length(upazila) <= 80),
  last_donated_on  date check (last_donated_on is null or last_donated_on <= current_date),
  is_available     boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index blood_donors_lookup_idx on public.blood_donors (blood_group, district_id) where is_available;
create trigger blood_donors_updated_at before update on public.blood_donors
  for each row execute function public.set_updated_at();

-- Contact relay.
create type public.relay_target as enum ('blood_donor', 'lost_found_item', 'volunteer');
create type public.relay_status as enum ('pending', 'accepted', 'declined', 'expired');

create table public.contact_relay_requests (
  id                 uuid primary key default gen_random_uuid(),
  target_kind        public.relay_target not null,
  target_id          uuid not null,
  requester_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  message            text not null check (char_length(btrim(message)) between 5 and 500),
  requester_contact  text check (requester_contact is null or char_length(requester_contact) <= 120),  -- shared voluntarily
  urgency            text not null default 'normal' check (urgency in ('normal', 'urgent')),
  status             public.relay_status not null default 'pending',
  responded_at       timestamptz,
  created_at         timestamptz not null default now()
);
create index relay_target_idx    on public.contact_relay_requests (target_kind, target_id, created_at desc);
create index relay_requester_idx on public.contact_relay_requests (requester_id, created_at desc);

-- Who owns the thing being contacted? (lost_and_found_items is created in 0008;
-- plpgsql resolves the table at call time, so the forward reference is fine.)
create or replace function public.relay_target_owner(p_kind public.relay_target, p_id uuid)
returns uuid
language plpgsql stable security definer
set search_path = ''
as $$
begin
  case p_kind
    when 'blood_donor'     then return (select user_id     from public.blood_donors          where id = p_id);
    when 'volunteer'       then return (select user_id     from public.volunteers            where id = p_id);
    when 'lost_found_item' then return (select reporter_id from public.lost_and_found_items  where id = p_id);
  end case;
  return null;
end $$;

create or replace function public.relay_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  owner uuid := public.relay_target_owner(new.target_kind, new.target_id);
begin
  if tg_op = 'INSERT' then
    if owner is null then
      raise exception 'contact target not found' using errcode = '23503';
    end if;
    if owner = new.requester_id then
      raise exception 'cannot contact yourself' using errcode = '22023';
    end if;
    if not public.is_privileged() and (
         select count(*) from public.contact_relay_requests
          where requester_id = new.requester_id and created_at > now() - interval '24 hours') >= 10 then
      raise exception 'daily contact request limit reached' using errcode = '54000';
    end if;
    new.status := 'pending';
    new.responded_at := null;
  else
    -- Only the status may change, and only the target's owner (or staff) may change it.
    if new.target_kind <> old.target_kind or new.target_id <> old.target_id
       or new.requester_id <> old.requester_id or new.message <> old.message
       or new.requester_contact is distinct from old.requester_contact then
      raise exception 'contact requests are immutable' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if not (public.is_privileged() or owner = auth.uid()) then
        raise exception 'only the recipient can answer a contact request' using errcode = '42501';
      end if;
      new.responded_at := now();
    end if;
  end if;
  return new;
end $$;
create trigger relay_guard before insert or update on public.contact_relay_requests
  for each row execute function public.relay_guard();

-- ── RLS ──────────────────────────────────────────────────────────────────────
alter table public.community_posts        enable row level security;
alter table public.community_replies      enable row level security;
alter table public.blood_donors           enable row level security;
alter table public.contact_relay_requests enable row level security;

create policy "posts: public read published" on public.community_posts
  for select to anon, authenticated using (status = 'published' or author_id = auth.uid() or public.is_staff());
create policy "posts: author create" on public.community_posts
  for insert to authenticated with check (author_id = auth.uid());
create policy "posts: author update" on public.community_posts
  for update to authenticated using (author_id = auth.uid() or public.is_staff()) with check (author_id = auth.uid() or public.is_staff());
create policy "posts: author or staff delete" on public.community_posts
  for delete to authenticated using (author_id = auth.uid() or public.is_staff());

create policy "replies: public read published" on public.community_replies
  for select to anon, authenticated using (status = 'published' or author_id = auth.uid() or public.is_staff());
create policy "replies: author create" on public.community_replies
  for insert to authenticated
  with check (author_id = auth.uid() and status = 'published'
              and exists (select 1 from public.community_posts p where p.id = post_id and p.status = 'published'));
create policy "replies: author or staff update" on public.community_replies
  for update to authenticated using (author_id = auth.uid() or public.is_staff()) with check (author_id = auth.uid() or public.is_staff());
create policy "replies: author or staff delete" on public.community_replies
  for delete to authenticated using (author_id = auth.uid() or public.is_staff());

-- Donor rows are private; the directory is served by search_blood_donors().
create policy "donors: own row" on public.blood_donors
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "donors: staff read" on public.blood_donors
  for select to authenticated using (public.is_staff());

create policy "relay: requester or recipient read" on public.contact_relay_requests
  for select to authenticated
  using (requester_id = auth.uid() or public.relay_target_owner(target_kind, target_id) = auth.uid() or public.is_staff());
create policy "relay: signed-in users create" on public.contact_relay_requests
  for insert to authenticated with check (requester_id = auth.uid());
create policy "relay: recipient answers" on public.contact_relay_requests
  for update to authenticated
  using (public.relay_target_owner(target_kind, target_id) = auth.uid() or public.is_staff())
  with check (public.relay_target_owner(target_kind, target_id) = auth.uid() or public.is_staff());

-- Directory search. Donors are "eligible" 120 days after their last donation
-- (the common 4-month interval used by Bangladeshi blood banks).
create or replace function public.search_blood_donors(
  p_group     public.blood_group,
  p_district  text,                 -- district slug
  p_upazila   text default null,
  p_limit     int default 30
)
returns table (donor_id uuid, display_name text, blood_group public.blood_group,
               district_slug text, district_name_en text, district_name_bn text,
               upazila text, eligible boolean, last_donated_on date)
language sql stable security definer
set search_path = ''
as $$
  select b.id, b.display_name, b.blood_group, d.slug, d.name_en, d.name_bn, b.upazila,
         (b.last_donated_on is null or b.last_donated_on <= current_date - 120),
         b.last_donated_on
  from public.blood_donors b
  join public.districts d on d.id = b.district_id
  where b.is_available and b.blood_group = p_group and d.slug = p_district
    and (p_upazila is null or b.upazila ilike p_upazila)
  order by 8 desc, b.last_donated_on nulls first, b.updated_at desc
  limit least(greatest(p_limit, 1), 100)
$$;
grant execute on function public.search_blood_donors(public.blood_group, text, text, int) to anon, authenticated;
