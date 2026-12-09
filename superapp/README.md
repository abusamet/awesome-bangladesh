# Awesome Bangladesh · Super App

A bilingual (বাংলা / English) super app for Bangladesh: explore all 64 districts and the 3 UNESCO World Heritage Sites, plan trips in BDT/USD, join the domestic and diaspora volunteer network with a shareable photo card, find blood donors, give to verified causes, calculate Zakat, report lost items safely, and reach emergency help in one tap.

This folder is the product. The rest of the repository is the community-curated [Awesome Bangladesh developer list](../README.md).

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Research, UX/navigation architecture, volunteer + Viral Photo Card Studio spec | ✅ in [`docs/phase-1`](docs/phase-1) |
| 2 | PostgreSQL/Supabase schema, RLS, seed data, media hydrator | ✅ in [`supabase/`](supabase), [`data/`](data), [`scripts/`](scripts), [`docs/phase-2`](docs/phase-2) |
| 3 | Next.js + TypeScript + Tailwind + shadcn/ui app with every module working | ⏸ waiting for approval |

## Read first

1. [Super app research and competitive edge](docs/phase-1/01-super-app-research.md)
2. [UX and navigation architecture](docs/phase-1/02-ux-navigation-architecture.md)
3. [Volunteer network and Viral Photo Card Studio](docs/phase-1/03-volunteer-viral-card-studio.md)
4. [Database design and media pipeline](docs/phase-2/database-design.md)

## Quick start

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
