# 1 · Bangladesh super app research and competitive edge

_Phase 1 deliverable · December 2026_

## The short version

Bangladesh already has excellent single-purpose apps. People pay with bKash or Nagad, ride and order with Pathao, buy bus and launch tickets on Shohoz, book a plumber on Sheba.xyz and top up on MyGP. What nobody owns is **the country itself**: where to go, what it means, how to help, who to call, and how the diaspora stays part of it.

Awesome Bangladesh wins by being the **Bangladesh layer** on top of those apps. It does not compete on payments, rides or telecom. It links out to them (and pays through them) and owns five things none of them do:

1. **Place and heritage knowledge** for all 64 districts, in Bangla and English.
2. **A volunteer identity** that people want to show off (the Member ID + viral photo card).
3. **Civic and emergency utility** with no ads, no politics and no login wall.
4. **Diaspora connection**: a home district, a squad and a card for the millions of Bangladeshis living abroad.
5. **Trust rails for giving**: NGOAB-verified campaigns, a Zakat calculator and a privacy-safe lost & found board.

## Ecosystem benchmark

| App | What it owns | Scale signal | What it does not do |
|---|---|---|---|
| **bKash** | Mobile money (send, pay, cash-out, bills) | Over 8 crore (80 million) customers and 3.5 lakh agents, reported May 2026 ([Omno summary of bKash figures](https://omno.com/coverage/bangladesh/)) | Content, travel planning, civic info, volunteering |
| **Nagad** | Mobile money, government disbursements | One of the three providers (with bKash and Rocket) that handle almost all MFS value; MFS accounts reached 236.7 million by December 2024 (Bangladesh Bank data as reported in industry press) | Same as bKash |
| **Pathao** | Rides, food and parcel delivery | The default ride and delivery app in Dhaka and Chattogram | Anything outside on-demand logistics |
| **Shohoz** | Bus, launch, event tickets; rides | The main online ticketing channel for intercity buses and river launches | Trip planning, destination content, permits |
| **Sheba.xyz** | Home services marketplace | Hundreds of service categories in major cities | Tourism, civic, community |
| **MyGP** | Grameenphone account, bundles, content | Every Grameenphone subscriber is a potential user | Operator-locked; no neutral civic or travel layer |

Exact user counts for Pathao, Shohoz, Sheba.xyz and MyGP are not published consistently, so this table does not quote them.

### Where the gap is

- **Tourism content is scattered.** Destination knowledge lives in Facebook groups, YouTube vlogs and dated blogs. None of it carries permit rules (Sundarbans, Chittagong Hill Tracts, Saint Martin's), seasons or prices in one place.
- **Civic information is fragmented across ministries.** Helplines (999, 333, 109, 16263), holidays, postcodes and the Constitution exist, but no single bilingual, mobile-first, neutral place holds them.
- **Volunteering is event-by-event.** Flood relief, blood donation and heritage clean-ups organise on Facebook every season and then disappear. There is no persistent identity, squad or district map of who can help.
- **The diaspora has no product.** Remittances flow through MFS apps; culture, belonging and home-district ties have no home.
- **Giving lacks trust signals.** Campaign posts rarely show NGO Affairs Bureau (NGOAB) registration, and there is no simple Zakat tool in Bangla.

## Positioning

> **Awesome Bangladesh — the whole country in one app. Explore it, plan it, help it.**
> **অসাধারণ বাংলাদেশ — পুরো দেশ এক অ্যাপে। চিনুন, ঘুরুন, পাশে দাঁড়ান।**

| Audience | Job to be done | Hero modules |
|---|---|---|
| Young urban Bangladeshis (18–30) | "Show who I am and what I stand for; find weekend trips" | Volunteer + Photo Card Studio, Explore, Tour Planner |
| Diaspora (UK, Middle East, North America, Malaysia, Italy…) | "Stay part of home; help my district; show my roots" | Global Bridge card, Diaspora Champion squad, Community |
| International tourists | "Where should I go, when, how much, what permits?" | Explore, UNESCO heritage, Tour Planner (USD), SOS |
| Researchers and students | "Reliable bilingual facts with sources" | Encyclopedia & Civic reference |
| Everyone in a crisis | "Who do I call? Who has O- blood in my district?" | SOS bar, Blood Network, Lost & Found |

## Why it can win

1. **A growth loop the others don't have.** Each volunteer gets a Member ID and a designed card that is worth posting. Every post carries `#AwesomeBangladesh #AmiBangladesh` and a link back to their card page, which invites the next volunteer (details in [03-volunteer-viral-card-studio.md](03-volunteer-viral-card-studio.md)).
2. **Content that compounds.** 64 districts × bilingual highlights × verified, credited imagery is a durable SEO and sharing asset that transactional apps never build.
3. **Partner, don't fight.** Pay through bKash, Nagad and SSLCommerz; link to Shohoz for tickets and Pathao for rides. Every integration makes the big apps a distribution partner rather than a rival.
4. **Trust by design.** Row-Level Security keeps phone numbers private; contact happens through a relay. Charity listings require NGOAB verification. Politics content is sourced and neutral. These are database rules, not just policy text (see [Phase 2 database design](../phase-2/database-design.md)).
5. **Bangla-first.** Bangla is the default locale, search understands Bangla script and old English spellings (Comilla/Cumilla, Jessore/Jashore, Bogra/Bogura), and the photo cards render Bangla correctly.

## Trust and neutrality principles

- **Politics is reference, not opinion.** The Politics & Governance module covers the Constitution, the 300 Jatiya Sangsad constituencies, ministries, election history and citizen rights. Every statement links to its source (Wikipedia/Wikidata revision or an official document). There are no party colours, ratings, endorsements, leader rankings or "who is better" content anywhere in the product. Naming of places and institutions follows official usage without commentary.
- **Moderators can flag**, and flagged politics content is hidden until reviewed (enforced in RLS).
- **No dark patterns in giving.** Campaign totals come only from settled payments; organisers cannot edit them.
- **Privacy first.** Public pages never show a phone number, an exact location of a lost item, or a full NID/passport number.

## Monetisation options (for later, not Phase 3)

Sponsored, clearly labelled destination features from tourism boards and licensed tour operators; affiliate bookings (hotels, launches, buses); a small optional platform tip on donations (never a cut of the donation); premium printed volunteer kits. None of these needs ads in the civic, SOS or politics modules, which stay ad-free.

## Key risks

| Risk | Mitigation |
|---|---|
| Fake or abusive volunteer profiles on a public wall | Wall shows only verified (OTP-confirmed) volunteers; staff can suspend; names and pledges are length-limited |
| Charity fraud | Campaigns cannot go live without staff-checked NGOAB registration (database constraint) |
| Political capture or perceived bias | Sourced-only content, flagging, no opinion fields in the schema |
| Image licensing | Media hydrator accepts only CC0, public domain, CC BY, CC BY-SA, Unsplash and Pexels, and stores the credit line with every image |
| Permit rules change (Saint Martin's, CHT) | Permit notes are data, editable by staff, and always say "check the current notice" |
| SMS cost for phone OTP in Bangladesh | Start with email magic links and WhatsApp-friendly flows; add a local SMS gateway through a Supabase Auth hook |
