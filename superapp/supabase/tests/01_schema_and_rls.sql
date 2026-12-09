-- ─────────────────────────────────────────────────────────────────────────────
-- Behaviour and Row-Level Security tests. Run by scripts/test-db.sh.
-- Each check raises an exception on failure, so ON_ERROR_STOP aborts the run.
-- ─────────────────────────────────────────────────────────────────────────────
\set ON_ERROR_STOP 1
\o /dev/null
\set alice '''aaaaaaaa-0000-4000-8000-000000000001'''
\set bilal '''bbbbbbbb-0000-4000-8000-000000000002'''
\set admin '''cccccccc-0000-4000-8000-000000000003'''

create or replace function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAIL: %', label; end if;
  raise notice 'pass: %', label;
end $$;

-- psql helper: become a signed-in user / anonymous visitor / back to superuser
\set as_alice 'reset role; select set_config(''request.jwt.claim.sub'', ' :alice ', false); set role authenticated;'
\set as_bilal 'reset role; select set_config(''request.jwt.claim.sub'', ' :bilal ', false); set role authenticated;'
\set as_admin 'reset role; select set_config(''request.jwt.claim.sub'', ' :admin ', false); set role authenticated;'
\set as_anon  'reset role; select set_config(''request.jwt.claim.sub'', '''', false); set role anon;'
\set as_service 'reset role; select set_config(''request.jwt.claim.sub'', '''', false); set role service_role;'
\set as_root 'reset role; select set_config(''request.jwt.claim.sub'', '''', false);'

set client_min_messages = notice;

-- ── Reference data ──────────────────────────────────────────────────────────
select pg_temp.ok((select count(*) from divisions) = 8, '8 divisions');
select pg_temp.ok((select count(*) from districts) = 64, '64 districts');
select pg_temp.ok((select count(*) from places where kind = 'unesco') = 3, '3 UNESCO sites');
select pg_temp.ok((select count(*) from places where kind <> 'unesco') = 15, '15 top destinations');
select pg_temp.ok(not exists (select 1 from districts where cardinality(highlights_en) = 0 or name_bn = ''), 'every district has BN name + highlights');
select pg_temp.ok((select count(*) from helplines where number in ('999', '333', '109', '16263')) = 4, 'SOS helplines seeded');
select pg_temp.ok((select json_agg(c order by c) from (select count(*) c from districts group by division_id) s)::text = '[4, 4, 6, 8, 8, 10, 11, 13]', 'districts per division = 4,4,6,8,8,10,11,13');

-- ── Bilingual fuzzy search ──────────────────────────────────────────────────
\set as_anon_q 'reset role; set role anon;'
:as_anon
select pg_temp.ok(exists (select 1 from search_all('Comilla') where kind = 'district' and slug = 'cumilla'), 'search: old spelling Comilla → Cumilla');
select pg_temp.ok(exists (select 1 from search_all('কুমিল্লা') where slug = 'cumilla'), 'search: Bangla কুমিল্লা → Cumilla');
select pg_temp.ok(exists (select 1 from search_all('jesore') where slug = 'jashore'), 'search: typo jesore → Jashore');
select pg_temp.ok(exists (select 1 from search_all('coxs bazar') where slug = 'coxs-bazar'), 'search: coxs bazar → Cox’s Bazar');
select pg_temp.ok((select slug from search_all('সুন্দরবন') limit 1) = 'sundarbans', 'search: সুন্দরবন → Sundarbans first');
select pg_temp.ok((select slug from nearest_districts(23.7104, 90.4074, 1)) = 'dhaka', 'PostGIS: nearest district to Old Dhaka is Dhaka');

-- ── Users ───────────────────────────────────────────────────────────────────
:as_root
insert into auth.users (id, email, raw_user_meta_data) values
  (:alice, 'alice@example.com', '{"display_name":"Alice","locale":"en"}'),
  (:bilal, 'bilal@example.com', '{"display_name":"Bilal"}'),
  (:admin, 'admin@example.com', '{}');
update profiles set role = 'admin' where id = :admin;
select pg_temp.ok((select count(*) from profiles) = 3, 'profiles auto-created for new users');

:as_alice
select pg_temp.ok((select count(*) from profiles) = 1, 'RLS: member sees only own profile');
do $$ begin
  update profiles set role = 'admin' where id = auth.uid();
  raise exception 'FAIL: self-promotion allowed';
exception when insufficient_privilege then raise notice 'pass: member cannot promote self';
end $$;

-- ── Volunteers ──────────────────────────────────────────────────────────────
insert into volunteers (user_id, member_id, display_name, scope, division_id, district_id, squad_role, blood_group, pledge, status)
select auth.uid(), 'ABD-2026-AAAAAA', 'Alice R.', 'domestic', dv.id, d.id, 'blood_hero', 'O+', 'I will donate blood twice a year.', 'verified'
from districts d join divisions dv on dv.id = d.division_id where d.slug = 'dhaka';
select pg_temp.ok((select member_id ~ '^ABD-20[0-9]{2}-[A-HJ-NP-Z2-9]{6}$' and member_id <> 'ABD-2026-AAAAAA' from volunteers), 'member id generated server-side (client value ignored)');
select pg_temp.ok((select status = 'pending' from volunteers), 'new volunteer starts pending even if client sends verified');

do $$ begin
  insert into volunteers (user_id, display_name, scope, division_id, district_id, squad_role)
  select auth.uid(), 'Mismatch', 'domestic', (select id from divisions where slug = 'sylhet'), (select id from districts where slug = 'dhaka'), 'heritage_guardian';
  raise exception 'FAIL: district outside its division accepted';
exception when foreign_key_violation or unique_violation then raise notice 'pass: district must belong to chosen division';
end $$;

:as_bilal
do $$ begin
  insert into volunteers (user_id, display_name, scope, country_code, city, squad_role)
  values (auth.uid(), 'Bilal', 'abroad', 'BD', 'Dhaka', 'diaspora_champion');
  raise exception 'FAIL: abroad volunteer with country BD accepted';
exception when check_violation then raise notice 'pass: abroad scope rejects country BD';
end $$;
do $$ begin
  insert into volunteers (user_id, display_name, scope, country_code, city, squad_role)
  values (auth.uid(), 'Bilal', 'abroad', 'GB', 'London', 'district_ambassador');
  raise exception 'FAIL: district ambassador abroad accepted';
exception when check_violation then raise notice 'pass: District Ambassador is domestic-only';
end $$;
insert into volunteers (user_id, display_name, display_name_bn, scope, country_code, city, home_district_id, squad_role, pledge)
values (auth.uid(), 'Bilal Ahmed', 'বিলাল আহমেদ', 'abroad', 'GB', 'London', (select id from districts where slug = 'sylhet'), 'diaspora_champion', 'Bridging London and Sylhet.');
select pg_temp.ok((select count(*) from volunteers) = 1, 'RLS: volunteer sees only own row');
select pg_temp.ok((select count(*) from volunteer_contacts) = 0, 'RLS: no access to others’ contacts');

:as_alice
insert into volunteer_contacts (volunteer_id, full_name, phone_e164, consent_contact)
select id, 'Alice Rahman', '+8801712345689', true from volunteers;
update volunteers set status = 'verified', member_id = 'ABD-2026-ZZZZZZ', pledge = 'Updated pledge';
select pg_temp.ok((select status = 'pending' and member_id <> 'ABD-2026-ZZZZZZ' and pledge = 'Updated pledge' from volunteers), 'owner edits pledge but cannot self-verify or change member id');

:as_bilal
select pg_temp.ok((select count(*) from volunteer_contacts) = 0, 'RLS: Bilal cannot read Alice’s phone');

:as_anon
select pg_temp.ok((select count(*) from volunteers) = 0, 'RLS: anon cannot read volunteers table directly');
select pg_temp.ok((select count(*) from search_volunteer_wall()) = 0, 'wall hides unverified volunteers');

:as_admin
update volunteers set status = 'verified';
select pg_temp.ok((select count(*) from volunteers where verified_at is not null) = 2, 'admin verifies volunteers (verified_at stamped)');

:as_anon
select pg_temp.ok((select count(*) from search_volunteer_wall()) = 2, 'wall shows verified volunteers');
select pg_temp.ok((select count(*) from search_volunteer_wall(p_scope => 'abroad', p_country => 'gb')) = 1, 'wall filter: abroad + country');
select pg_temp.ok((select display_name from search_volunteer_wall('bilal')) = 'Bilal Ahmed', 'wall search by name');
select pg_temp.ok((select display_name from search_volunteer_wall('বিলাল')) = 'Bilal Ahmed', 'wall search in Bangla');
select pg_temp.ok((select count(*) from search_volunteer_wall(p_district => 'dhaka')) = 1, 'wall filter: district');
select pg_temp.ok((get_trend_stats() ->> 'volunteers_total')::int = 2 and (get_trend_stats() ->> 'countries_covered')::int = 1, 'trend counter');

-- ── Photo cards + social trend events ───────────────────────────────────────
:as_alice
do $$ begin
  insert into volunteer_photo_cards (volunteer_id, template, format, width, height, storage_path, caption)
  select id, 'emerald_pride', 'story_9x16', 1080, 1080, 'x/y.png', 'caption' from volunteers;
  raise exception 'FAIL: wrong story dimensions accepted';
exception when check_violation then raise notice 'pass: 9:16 card must be 1080×1920';
end $$;
do $$ begin
  insert into volunteer_photo_cards (volunteer_id, template, format, width, height, storage_path, caption, hashtags)
  select id, 'emerald_pride', 'post_1x1', 1080, 1080, 'x/y.png', 'caption', array['no-hash'] from volunteers;
  raise exception 'FAIL: malformed hashtag accepted';
exception when check_violation then raise notice 'pass: hashtags validated';
end $$;
insert into volunteer_photo_cards (id, volunteer_id, template, format, width, height, storage_path, public_url, caption, hashtags)
select 'dddddddd-0000-4000-8000-000000000004', id, 'crimson_viral', 'post_1x1', 1080, 1080,
       auth.uid() || '/card.png', 'https://cdn.example/card.png', 'আমি বাংলাদেশ!',
       array['#AwesomeBangladesh', '#AmiBangladesh', '#BangladeshVolunteer', '#আমিবাংলাদেশ']
from volunteers;

:as_anon
insert into social_trend_events (event_type, card_id, hashtags) values
  ('share_whatsapp', 'dddddddd-0000-4000-8000-000000000004', array['#AwesomeBangladesh']),
  ('share_whatsapp', 'dddddddd-0000-4000-8000-000000000004', array['#AwesomeBangladesh']),
  ('card_downloaded', 'dddddddd-0000-4000-8000-000000000004', '{}');
select pg_temp.ok((select count(*) from social_trend_events) = 0, 'RLS: anon cannot read raw trend events');
select pg_temp.ok((select share_whatsapp = 2 and download_count = 1 from volunteer_photo_cards), 'share counters roll up from events');
select pg_temp.ok((select latest_card_url from search_volunteer_wall(p_district => 'dhaka')) = 'https://cdn.example/card.png', 'wall shows latest card');
select pg_temp.ok((get_trend_stats() -> 'top_hashtags_7d' -> 0 ->> 'tag') = '#awesomebangladesh', 'top hashtags');

-- ── Lost & found + contact relay ───────────────────────────────────────────
:as_bilal
insert into lost_and_found_items (id, kind, category, title, description, district_id, occurred_on)
values ('eeeeeeee-0000-4000-8000-000000000005', 'lost', 'missing_person', 'Missing: elderly man near Sadarghat',
        'Wearing a white panjabi, last seen at the launch terminal.', (select id from districts where slug = 'dhaka'), current_date);
insert into lost_found_private (item_id, reporter_phone_e164, exact_lat, exact_lng)
values ('eeeeeeee-0000-4000-8000-000000000005', '+8801812345677', 23.708812, 90.410144);
select pg_temp.ok((select status = 'pending_review' and contact_masked = '+880 18•• ••• •77' and approx_lat = 23.71 from lost_and_found_items),
  'missing-person post held for review; phone masked; location rounded');

:as_anon
select pg_temp.ok((select count(*) from lost_and_found_items) = 0, 'pending missing-person post hidden from public');

:as_admin
update lost_and_found_items set status = 'open';
select pg_temp.ok((select moderated_by = auth.uid() from lost_and_found_items), 'moderator stamped');

:as_anon
select pg_temp.ok((select count(*) from search_lost_found(p_lat => 23.70, p_lng => 90.40, p_radius_km => 5)) = 1, 'PostGIS radius search finds the post');
select pg_temp.ok((select count(*) from search_lost_found(p_lat => 22.33, p_lng => 91.83, p_radius_km => 5)) = 0, 'radius search excludes far posts');
select pg_temp.ok((select count(*) from lost_found_private) = 0, 'RLS: exact location and phone are private');

:as_alice
insert into contact_relay_requests (target_kind, target_id, message, requester_contact)
values ('lost_found_item', 'eeeeeeee-0000-4000-8000-000000000005', 'I think I saw him at Gulistan today.', '+8801712345689');
do $$ begin
  update contact_relay_requests set status = 'accepted';
  if found then raise exception 'FAIL: requester answered own request'; end if;
  raise notice 'pass: requester cannot answer own request';
exception when insufficient_privilege then raise notice 'pass: requester cannot answer own request';
end $$;

:as_bilal
select pg_temp.ok((select count(*) from contact_relay_requests) = 1, 'recipient sees relay request');
update contact_relay_requests set status = 'accepted';
select pg_temp.ok((select status = 'accepted' and responded_at is not null from contact_relay_requests), 'recipient accepts');
update lost_and_found_items set status = 'reunited';
select pg_temp.ok((select reunited_at is not null from lost_and_found_items), 'reporter marks reunited');

-- ── Charity, donations, zakat ──────────────────────────────────────────────
:as_alice
insert into charity_campaigns (slug, organization_name, title_en, title_bn, summary_en, summary_bn, category, goal_bdt, status, ngoab_verified)
values ('sylhet-flood-relief', 'Example Relief Trust', 'Sylhet flood relief', 'সিলেট বন্যা ত্রাণ', 'Dry food and water.', 'শুকনো খাবার ও পানি।', 'disaster_relief', 500000, 'active', true);
select pg_temp.ok((select status = 'draft' and not ngoab_verified from charity_campaigns), 'organiser cannot self-verify or self-activate');
update charity_campaigns set status = 'pending_review';

:as_anon
select pg_temp.ok((select count(*) from charity_campaigns) = 0, 'unverified campaign not public');

:as_admin
do $$ begin
  update charity_campaigns set status = 'active';
  raise exception 'FAIL: activated without NGOAB verification';
exception when check_violation then raise notice 'pass: active requires NGOAB verification';
end $$;
update charity_campaigns set ngoab_registration_no = '0000', ngoab_verified = true, status = 'active', is_zakat_eligible = true;

:as_alice
insert into donations (id, campaign_id, amount_bdt, method, is_zakat, donor_display_name, status)
select 'ffffffff-0000-4000-8000-000000000006', id, 2500, 'bkash', true, 'Alice', 'succeeded' from charity_campaigns;
select pg_temp.ok((select status = 'initiated' from donations), 'donor cannot mark own donation paid');
update donations set status = 'succeeded';   -- no UPDATE policy: silently affects 0 rows
select pg_temp.ok((select status = 'initiated' from donations), 'only the payment gateway may settle donations');

:as_service
update donations set status = 'succeeded', gateway_ref = 'BKASH-TEST-1';

:as_anon
select pg_temp.ok((select raised_bdt = 2500 and donor_count = 1 from charity_campaigns), 'raised_bdt rolls up from settled donations');
select pg_temp.ok((select name from get_campaign_supporters('sylhet-flood-relief')) = 'Alice', 'supporters list');

:as_admin
insert into zakat_nisab_rates (effective_date, gold_22k_bdt_per_gram, silver_22k_bdt_per_gram) values (current_date, 15000, 250);
:as_anon
select pg_temp.ok((calculate_zakat(p_cash_bdt => 1000000) ->> 'zakat_bdt')::numeric = 25000, 'zakat: 2.5% of 10 lakh = 25,000');
select pg_temp.ok((calculate_zakat(p_cash_bdt => 100000) ->> 'is_due')::boolean = false, 'zakat: below silver nisab (153,090) not due');

-- ── Tour planner ───────────────────────────────────────────────────────────
:as_alice
insert into tour_itineraries (id, title, start_date, end_date, travelers, tier, usd_bdt_rate, is_foreign_visitor)
values ('99999999-0000-4000-8000-000000000007', 'Hill Tracts escape', date '2027-01-10', date '2027-01-13', 2, 'comfort', 122.5, true);
insert into tour_itinerary_stops (itinerary_id, day_number, position, place_id, title, transport_mode, lodging_bdt, food_bdt, transport_bdt)
select '99999999-0000-4000-8000-000000000007', 2, 1, id, 'Sajek sunrise', 'car', 4000, 1500, 3000 from places where slug = 'sajek-valley';
select pg_temp.ok((select season = 'winter' and day_count = 4 and budget_bdt = 8500 and budget_usd = 69.39
                     and jsonb_array_length(permit_alerts) = 1 from tour_itineraries), 'itinerary: season, days, BDT/USD budget, CHT permit alert');
do $$ begin
  insert into tour_itinerary_stops (itinerary_id, day_number, district_id, title)
  values ('99999999-0000-4000-8000-000000000007', 9, 1, 'Out of range');
  raise exception 'FAIL: stop outside trip accepted';
exception when invalid_parameter_value then raise notice 'pass: stops must fall inside the trip';
end $$;

:as_bilal
select pg_temp.ok((select count(*) from tour_itineraries) = 0, 'RLS: private itinerary hidden from others');

-- ── Blood donors ───────────────────────────────────────────────────────────
:as_bilal
insert into blood_donors (display_name, blood_group, district_id, last_donated_on)
values ('Bilal', 'O+', (select id from districts where slug = 'sylhet'), current_date - 30);
:as_anon
select pg_temp.ok((select count(*) from blood_donors) = 0, 'RLS: donor table private');
select pg_temp.ok((select not eligible from search_blood_donors('O+', 'sylhet')), 'donor search: recent donor flagged not yet eligible');

-- ── Neutral civic cache ────────────────────────────────────────────────────
:as_admin
insert into wiki_politics_cache (lang, page_title, topic, title, source_url, neutrality_status)
values ('en', 'Constitution_of_Bangladesh', 'constitution', 'Constitution of Bangladesh', 'https://en.wikipedia.org/wiki/Constitution_of_Bangladesh', 'reviewed'),
       ('en', 'Flagged_page', 'election', 'Flagged page', 'https://en.wikipedia.org/wiki/Flagged_page', 'flagged');
:as_anon
select pg_temp.ok((select count(*) from wiki_politics_cache) = 1, 'flagged politics content hidden until reviewed');
select pg_temp.ok((select is_politics from wiki_politics_cache), 'constitution topic tagged as politics');

-- ── Storage ────────────────────────────────────────────────────────────────
:as_alice
insert into storage.objects (bucket_id, name) values ('avatars', current_setting('request.jwt.claim.sub') || '/me.jpg');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('avatars', 'someone-else/me.jpg');
  raise exception 'FAIL: wrote into another user''s folder';
exception when insufficient_privilege then raise notice 'pass: uploads limited to own folder';
end $$;

:as_root
\echo 'ALL TESTS PASSED'
