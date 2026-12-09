# Awesome Bangladesh · Super App

A bilingual (বাংলা / English) super app for Bangladesh: explore all 64 districts and the 3 UNESCO World Heritage Sites, plan trips in BDT/USD, join the domestic and diaspora volunteer network with a shareable photo card, find blood donors, give to verified causes, calculate Zakat, report lost items safely, and reach emergency help in one tap.

This folder is the product. The rest of the repository is the community-curated [Awesome Bangladesh developer list](../README.md).

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Research, UX/navigation architecture, volunteer + Viral Photo Card Studio spec | ✅ in [`docs/phase-1`](docs/phase-1) |
| 2 | PostgreSQL/Supabase schema, RLS, seed data, media hydrator | ✅ in [`supabase/`](supabase), [`data/`](data), [`scripts/`](scripts), [`docs/phase-2`](docs/phase-2) |
| 3 | Next.js + TypeScript + Tailwind app with every module working end to end | ✅ in [`app/`](app), [`components/`](components), [`lib/`](lib); see [What works](#what-works) |

## Read first

1. [Super app research and competitive edge](docs/phase-1/01-super-app-research.md)
2. [UX and navigation architecture](docs/phase-1/02-ux-navigation-architecture.md)
3. [Volunteer network and Viral Photo Card Studio](docs/phase-1/03-volunteer-viral-card-studio.md)
4. [Database design and media pipeline](docs/phase-2/database-design.md)

## What works

Every screen below is live against Supabase, in Bangla and English, and is covered by `npm run test:e2e` (53 browser checks).

| Module | Path | Notes |
|---|---|---|
| Sign-in | `/sign-in` | 6-digit email code (Supabase OTP); no passwords |
| Volunteer registration | `/volunteer/join` | Domestic (division → district) or abroad (country + home district), squads, pledge, Member ID `ABD-YYYY-XXXXXX` |
| Viral Photo Card Studio | `/volunteer/studio` | Canvas; Emerald Pride, Crimson Viral, Golden Bengal, Global Bridge; 1080×1080 and 1080×1920; drag/zoom crop; Member ID badge and QR; `#AwesomeBangladesh #AmiBangladesh`; HD PNG; caption copy; Facebook/X/WhatsApp/native share with tracking |
| Volunteer Wall and public card | `/volunteer/wall`, `/v/[memberId]` | Search by name, district or Member ID; card PNG is the share image |
| Explore 64 districts and UNESCO | `/explore`, `/heritage`, `/places/[slug]` | Media galleries with credits; Wikipedia summaries |
| Wikipedia and civic viewer | `/wiki`, `/civic` | Sanitised articles, EN/BN switch, neutrality notice and reader flagging; politics content is sourced only, no ratings |
| Smart Tour Planner | `/plan` | Live BDT/USD estimate, CHT and Sundarbans permit alerts, day-by-day plan, save, add stops, share link |
| SOS and Help | SOS bar, `/help` | 999 · 333 · 109 · 16263 one-tap dial, share location, currency converter |
| Blood donors | `/blood` | Phone numbers never shown; private request relay that the donor accepts in My account |
| Community | `/community` | District and diaspora feeds, events, travel buddies, replies |
| Charity pledges | `/give`, `/give/new` | NGOAB-verified campaigns only; bKash, Nagad, SSLCommerz (cards) and Stripe adapters appear when their keys are set |
| Zakat calculator | `/zakat` | 2.5% in BDT; silver or gold nisab from the latest BAJUS rate (staff enter it); pay into Zakat-eligible campaigns |
| Lost & Found | `/lost-found` | Live board, search, filters, “near me”; masked contact; private photos; NID/passport and missing-person posts reviewed first |
| Moderation | `/admin` | Verify campaigns, approve Lost & Found posts, enter nisab rates, review flagged pages, suspend volunteers, hide posts |

### Payments

Each gateway shows up in the pledge form only when all of its keys in `.env.local` are set, and money is marked received only after the server re-verifies it with the gateway (bKash execute, Nagad verify, SSLCommerz validator, Stripe session/webhook). For local work set `PAYMENTS_TEST_MODE=true` to get a clearly labelled test gateway with Approve/Decline buttons; it is ignored in production builds. The bKash, SSLCommerz and Stripe adapters follow the sandbox APIs but have not yet been run against live sandbox credentials; the Nagad adapter needs merchant keys to test.

## Run the app locally

```bash
cd superapp
npm install
cp .env.example .env.local     # fill in the Supabase URL/keys printed by `supabase start`; set PAYMENTS_TEST_MODE=true
npx supabase start             # local Postgres + Auth + Storage + Mailpit (sign-in codes appear at http://127.0.0.1:54324)
npm run dev                    # http://localhost:3000 (redirects to /bn)
npm run test:e2e               # in a second terminal, with the dev server running
```

To make yourself staff, run `update profiles set role = 'admin' where id = '<your user id>';` in the SQL editor.

## Quick start (database and media only)

```bash
cd superapp
npm install
cp .env.example .env.local          # never commit real keys

npm run db:seed:generate            # regenerate supabase/seed.sql from data/bangladesh-geo.ts
npm run db:test                     # needs local Postgres 15+ with PostGIS: migrations + seed + 67 RLS checks
npm test                            # media pipeline unit tests
npm run typecheck

supabase db push                    # apply migrations to your Supabase project
psql "$DATABASE_URL" -f supabase/seed.sql
npm run media:seed                  # hydrate ≥1600px credited imagery into Storage + media_assets
```

Node 22.18 or newer runs the TypeScript scripts directly; no build step.
