# Phase 2 · Database design and media pipeline

_Supabase (PostgreSQL 15+) · PostGIS · pg_trgm · Row-Level Security_

## Files

| Path | What it is |
|---|---|
| `supabase/migrations/2026120900000{1..12}_*.sql` | Schema, functions, triggers and RLS policies, in apply order |
| `data/bangladesh-geo.ts` | Source of truth for 8 divisions, 64 districts, 3 UNESCO sites and the top 15 destinations |
| `scripts/generate-seed-sql.ts` | Turns the data file into `supabase/seed.sql` (idempotent upserts + sanity checks) |
| `supabase/seed.sql` | Generated seed: divisions, districts, places, SOS helplines |
| `scripts/seed-media.ts` | High-resolution media hydrator (Wikipedia → Commons → Unsplash → Pexels) |
| `supabase/tests/` | Local Supabase shim + 67 behaviour/RLS checks, run by `scripts/test-db.sh` |

## Entity map

```mermaid
erDiagram
  divisions ||--o{ districts : has
  districts ||--o{ places : has
  divisions ||--o{ media_assets : illustrates
  districts ||--o{ media_assets : illustrates
  places ||--o{ media_assets : illustrates
  auth_users ||--|| profiles : has
  auth_users ||--o| volunteers : registers
  volunteers ||--|| volunteer_contacts : "private contact"
  volunteers ||--o{ volunteer_photo_cards : creates
  volunteer_photo_cards ||--o{ social_trend_events : "shares, downloads"
  districts ||--o{ volunteers : "domestic location"
  auth_users ||--o| blood_donors : "opts in"
  auth_users ||--o{ community_posts : writes
  community_posts ||--o{ community_replies : has
  auth_users ||--o{ charity_campaigns : organises
  charity_campaigns ||--o{ donations : receives
  auth_users ||--o{ lost_and_found_items : reports
  lost_and_found_items ||--|| lost_found_private : "private details"
  auth_users ||--o{ contact_relay_requests : sends
  auth_users ||--o{ tour_itineraries : plans
  tour_itineraries ||--o{ tour_itinerary_stops : has
  places ||--o{ tour_itinerary_stops : visits
  districts ||--o{ parliament_constituencies : contains
```

## Tables at a glance

| Table | Purpose | Key rules |
|---|---|---|
| `divisions`, `districts` | 8 + 64 with EN/BN names, old spellings (`aliases`), coordinates (+ PostGIS `geography`), highlights, Wikipedia slugs | `districts (id, division_id)` is unique so child tables can enforce "district belongs to division" |
| `places` | UNESCO sites and destinations: kind, best months, permit notes (EN/BN) | UNESCO rows must carry a UNESCO ref; permit-required rows must carry notes in both languages |
| `helplines` | 999, 333, 109, 16263 for the SOS bar | Public read |
| `profiles` | One per auth user; `role` = member / moderator / admin | Users can't change their own role (trigger) |
| `media_assets` | Every hydrated image: provider, licence, photographer, WebP/AVIF paths + URLs, variants, BlurHash, colour, EN/BN alt text | Long edge ≥ 1600px for non-staff uploads; attribution text required when the licence needs it; one primary image per subject |
| `volunteers` | Public-safe volunteer profile; `scope` domestic/abroad; squad; blood group; pledge; verification | Location check per scope; role/scope rules; server-generated `ABD-YYYY-XXXXXX` Member ID; users can't self-verify |
| `volunteer_contacts` | Legal name, phone, WhatsApp, email, consent | Owner and staff only |
| `volunteer_photo_cards` | Generated PNG cards: template, format, size, caption, hashtags, share counters | 1:1 must be 1080×1080, 9:16 must be 1080×1920; hashtags validated; counters start at 0 |
| `social_trend_events` | Append-only analytics (registrations, downloads, copies, shares, referrals) | Anyone may insert; only staff read raw rows; triggers roll up card counters |
| `community_posts`, `community_replies` | District/diaspora feeds, Q&A, travel buddies, events | Authors can hide their own posts; only moderators can restore or remove |
| `blood_donors` | Opt-in donor directory | Rows private; searched via `search_blood_donors()` which returns no contact data |
| `contact_relay_requests` | Privacy-safe "contact this person" for donors, lost & found, volunteers | 10 per user per day; only the recipient answers; immutable after sending |
| `charity_campaigns` | NGOAB registration, goal/raised BDT, Zakat flag, payment methods | Can't be `active` without staff NGOAB verification; organisers can't touch money columns |
| `donations` | bKash / Nagad / SSLCommerz / Stripe donations | Donors create `initiated`; only the gateway webhook (service role) settles; `raised_bdt` is recalculated from settled rows |
| `zakat_nisab_rates` | Daily BAJUS gold/silver prices | Feeds `calculate_zakat()` (2.5%, silver or gold nisab) |
| `lost_and_found_items` | Public board: category, district, day, ~1km location, masked contact, status open → reunited | Missing-person and ID-document posts start in `pending_review`; reporters can't edit masked or moderation fields |
| `lost_found_private` | Real phone/email, exact coordinates, last 4 characters of an ID number only | Reporter and staff only; a trigger derives the public masked fields |
| `tour_itineraries`, `tour_itinerary_stops` | Day-by-day plans with BDT/USD budget, season, CHT/Sundarbans/Saint Martin's permit alerts | Budget and permit alerts recalculated from stops; private unless shared by slug |
| `wiki_politics_cache` | Wikipedia/Wikidata extracts (EN/BN) with revision id, source URL, licence, citations | Politics topics auto-tagged; `flagged` rows hidden from the public until reviewed |
| `parliament_constituencies` | 300 seats as geography (number, name, district, upazilas) | No party or MP columns by design (neutrality) |

## Row-Level Security matrix

`R` read · `W` write · `own` only rows the user owns · `fn` only through a SECURITY DEFINER function that returns public-safe columns.

| Table | anon | member | moderator | admin | service role |
|---|---|---|---|---|---|
| divisions, districts, helplines, constituencies | R | R | R | RW | RW |
| places, media_assets, wiki cache | R (published/active/unflagged) | R | RW | RW | RW |
| profiles | — | R/W own | R | RW | RW |
| volunteers | fn (wall) | RW own (not status, ID) | RW | RW | RW |
| volunteer_contacts | — | RW own | RW | RW | RW |
| volunteer_photo_cards | R (verified owners) | R + create/delete own | RW | RW | RW |
| social_trend_events | insert | insert | R | R | RW |
| community_posts / replies | R published | RW own | RW | RW | RW |
| blood_donors | fn (search) | RW own | R | R | RW |
| contact_relay_requests | — | create; R own + addressed to me; answer if recipient | R | R | RW |
| charity_campaigns | R live | R live + RW own drafts | R | RW | RW |
| donations | fn (supporters) | R own, create `initiated` | — | R | RW (settle) |
| zakat_nisab_rates | R | R | R | RW | RW |
| lost_and_found_items | R open/reunited | RW own (limited status moves) | RW | RW | RW |
| lost_found_private | — | RW own | RW | RW | RW |
| tour_itineraries / stops | R public | RW own | — | — | RW |
| storage `media`, `avatars`, `photo-cards` | R | R + write in own `<uid>/` folder | R | R | RW |
| storage `lost-found` (private) | — | own folder | R | R | RW |

Guard triggers back the policies for column-level rules (who can verify, settle, moderate). They check `is_privileged()`, which is true for the service role, migrations and admins, and they run as SECURITY INVOKER so that check sees the real caller.

## Search

All searchable tables keep a generated `search_text` column: `search_norm()` lower-cases, removes accents, folds curly apostrophes and joins EN name, BN name and old spellings. A GIN trigram index on it powers:

- `search_all(q)` for the global search box (divisions, districts, places, live campaigns, encyclopedia).
- `search_volunteer_wall(q, …filters)`, `search_lost_found(q, …, lat, lng, radius)` and `search_blood_donors(group, district)`.

Verified in the tests: `Comilla`, `কুমিল্লা` and `jesore` find Cumilla and Jashore; `সুন্দরবন` ranks the Sundarbans first.

## Geography

`divisions`, `districts` and `places` store `lat`/`lng` plus a generated `geography(point, 4326)` column with GiST indexes. `nearest_districts(lat, lng)` powers "near me" and the SOS hospital lookup; `search_lost_found` uses `ST_DWithin` for radius search on the rounded public location.

Coordinates come from the Wikipedia API (December 2026). Eight entries had no coordinates on Wikipedia and use the district headquarters town instead (`coord_source = 'manual'`): Mymensingh and Rangpur divisions, and Jashore, Bogura, Pabna, Dinajpur, Habiganj and Moulvibazar districts. BBS geocodes are left empty for a later import from the BBS list.

## Media pipeline

```
data/bangladesh-geo.ts ──► 26 subjects (8 divisions, 3 UNESCO, 15 destinations)
        │
        ├─ 1. Wikipedia REST /page/summary → lead image → Commons imageinfo (licence, author)
        ├─ 2. Wikimedia Commons search "<name> Bangladesh" filetype:bitmap
        ├─ 3. Unsplash search (optional key) — hotlinked from Unsplash CDN, download ping sent
        └─ 4. Pexels search (optional key)
        │
        ▼  keep: long edge ≥ 1600px · CC0 / PD / CC BY / CC BY-SA / Unsplash / Pexels · landscape first
   sharp: auto-rotate → WebP q80 + AVIF q50 at 640/1280/1920/2400 · BlurHash 4×3 · dominant colour · SHA-256
        ▼
   Supabase Storage `media/<kind>/<slug>/<sha8>-<w>.{webp,avif}`  (or Cloudflare R2)
        ▼
   upsert public.media_assets (credit line, licence, alt EN/BN, variants, primary flag)
```

Run it:

```bash
cp .env.example .env.local        # add Supabase URL + service role key, MEDIA_USER_AGENT with a contact
npm install
npm run media:seed:dry            # search and rank only; no keys or writes needed
npm run media:seed                # full run (3 images per subject)
npm run media:seed -- --only=sundarbans,saint-martins-island --per-target=5
```

What we already know from the Wikipedia API: several lead images are below 1600px (Saint Martin's Island 1200px, Jaflong 800px, Mymensingh Division 960px). The hydrator skips them and falls back to Commons search, then Unsplash/Pexels, and exits non-zero listing any subject still without a qualifying image so nothing ships with a placeholder.

## Running the database locally

```bash
# Real Supabase project
supabase link --project-ref <ref>
supabase db push                  # applies supabase/migrations
psql "$DATABASE_URL" -f supabase/seed.sql

# Throwaway verification on plain Postgres 15+ with PostGIS (uses the test shim)
npm run db:test                   # applies all migrations, seeds twice (idempotency), runs 67 checks
```

## Deliberately left for Phase 3

- Upazila and union lists (≈ 495 upazilas, ≈ 4,500 unions) and postcodes: import from the BBS/Desh API rather than hand-typed.
- The 300 constituency rows: import from the Election Commission list with citations.
- Nisab rates: entered daily by staff (no stale numbers are seeded).
- Rate limiting for anonymous trend events at the API edge.
