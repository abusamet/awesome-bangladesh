# 2 · UX and navigation architecture

_Phase 1 deliverable · December 2026_

## Information architecture

Ten modules from the brief map to eight places a user can navigate to, plus Home and the always-visible SOS bar. Research (module 1) shapes the product rather than being a screen, and the Local Guide utilities live inside Help & Civic.

| # | Nav item (EN / বাংলা) | Covers modules | Primary routes |
|---|---|---|---|
| 0 | Home / হোম | — | `/` |
| 1 | Volunteer / স্বেচ্ছাসেবক | 2 · Volunteer network + Viral Card Studio | `/volunteer`, `/volunteer/join`, `/volunteer/studio`, `/volunteer/wall`, `/v/[memberId]` |
| 2 | Explore / ঘুরে দেখুন | 4 · 64 districts, heritage, UNESCO | `/explore`, `/explore/[division]`, `/explore/[division]/[district]`, `/places/[slug]`, `/heritage` |
| 3 | Plan a trip / ভ্রমণ পরিকল্পনা | 5 · Smart Tour Planner | `/plan`, `/plan/[id]`, `/trip/[shareSlug]` |
| 4 | Encyclopedia / জ্ঞানকোষ | 3 · Encyclopedia + 7 · Neutral civic reference | `/wiki`, `/wiki/[lang]/[title]`, `/civic`, `/civic/constitution`, `/civic/parliament`, `/civic/constituencies/[seat]` |
| 5 | Community / কমিউনিটি | 8 · District feeds, Q&A, travel buddies, events, blood network | `/community`, `/community/[district]`, `/blood` |
| 6 | Help & SOS / সাহায্য | 9 · Emergency + 6 · Local guide utilities | `/help`, `/help/guide` (postcodes, holidays, MFS/bank info) |
| 7 | Give / দান | 10 · Charity + Zakat | `/give`, `/give/[slug]`, `/zakat` |
| 8 | Lost & Found / হারানো-প্রাপ্তি | 10 · Lost & Found board | `/lost-found`, `/lost-found/report`, `/lost-found/[id]` |

All routes live under a locale segment: `/bn/...` (default) and `/en/...`. The language toggle swaps the segment and keeps the rest of the path, so a shared link opens in the language it was shared in.

## The navigation shell

### Desktop (≥ 1024px): top nav

```
┌───────────────────────────────────────────────────────────────────────────────────────┐
│ ◆ Awesome Bangladesh   Explore  Plan  Volunteer  Community  More ▾   [ 🔍 Search anything…  ⌘K ]  বাং|EN  (SOS 999)  ◯ │
└───────────────────────────────────────────────────────────────────────────────────────┘
```

- Sticky, 64px tall, glass surface (`backdrop-blur-xl`, `bg-white/70`, 1px `border-white/40`, soft shadow on scroll).
- **More ▾** opens the Bento Launcher as a mega-menu (Encyclopedia, Give, Zakat, Lost & Found, Help, Blood).
- **SOS 999** is a crimson pill that is always visible. Click opens the SOS sheet; it never navigates away.
- **Search** is centred and opens the command palette (`⌘K` / `Ctrl K` / `/`).

### Mobile (< 1024px): top bar + bottom tab bar

```
┌──────────────────────────────────┐
│ ◆ AB        🔍   বাং|EN   (SOS) │   ← 56px top bar, SOS always visible
│                                  │
│            content               │
│                                  │
├──────────────────────────────────┤
│  🏠      🧭      (✚)      👥     ▦ │   ← 64px bottom bar + safe-area inset
│ Home  Explore  Volunteer Community More│
└──────────────────────────────────┘
```

- Five tabs. The centre **Volunteer** tab is a raised emerald action button because it drives growth; long-press opens the Studio directly.
- **More** opens the Bento Launcher as a full-height bottom sheet.
- Tab bar hides on scroll down and returns on scroll up; it never hides on the SOS sheet or forms.
- Touch targets ≥ 48px; labels always visible (no icon-only tabs).

### Super App Bento Launcher

A 4-column grid on desktop, 2-column on mobile. Tiles vary in size to show priority:

```
┌───────────────────────┬───────────┬───────────┐
│ VOLUNTEER  (2×2)      │ EXPLORE   │ PLAN      │
│ live counter: 12,480  │ 64 dist.  │ ৳ / $     │
│ [Make my card →]      ├───────────┼───────────┤
│                       │ SOS (red) │ BLOOD     │
├───────────┬───────────┴───────────┼───────────┤
│ ENCYCLO-  │ GIVE + ZAKAT (2×1)    │ LOST &    │
│ PEDIA     │ 2.5% calculator       │ FOUND     │
├───────────┼───────────────────────┴───────────┤
│ CIVIC     │ COMMUNITY (2×1): your district feed│
└───────────┴───────────────────────────────────┘
```

Tiles show live data (volunteer counter from `get_trend_stats()`, the user's home district, latest Zakat nisab), so the launcher works as a dashboard as well as a menu.

### Unified EN/BN search (command palette)

- One input, results grouped: Districts · Places · Divisions · Campaigns · Encyclopedia · Actions.
- Backed by `public.search_all(q)`: trigram word-similarity over normalised Bangla and English names plus old spellings. Typing `comila`, `কুমিল্লা` or `Comilla` all find Cumilla.
- **Actions** are matched client-side from a static list: "Call 999", "Calculate Zakat", "Make my volunteer card", "Report something lost", "Find O- blood in Sylhet".
- Recent searches stored locally; nothing is sent to analytics except the result kind that was clicked.
- Debounced 150ms, minimum 2 characters, keyboard navigable, works with a Bangla IME (search on `compositionend`, not on every keystroke).

### SOS bar and sheet

Opening SOS shows four large one-tap buttons as `tel:` links, in this order: **999** National Emergency (police, fire, ambulance) · **333** Government information · **109** Women & child violence helpline · **16263** Shastho Batayon health line. Under them: "Nearest district hospital" (uses `nearest_districts()` with the device location, only after permission) and active cyclone/flood alerts. The sheet works offline (cached by the service worker) because emergencies don't wait for signal.

## Home screen (bento, editorial)

1. **Hero**: full-bleed, high-resolution image of a featured place (BlurHash placeholder → AVIF/WebP), bilingual headline, search.
2. **Live volunteer strip**: counter, newest verified cards scrolling, "Join your district" button.
3. **This season**: places whose `best_months` include the current month (e.g. Sundarbans and Sreemangal in winter; Ratargul and Tanguar Haor in monsoon).
4. **UNESCO trio**: Sundarbans, Bagerhat Mosque City, Paharpur.
5. **Your district** (if known): highlights, community posts, blood donors available.
6. **Give**: one verified campaign + Zakat calculator entry.

## Design system

### Colour tokens

| Token | Hex | Use | Contrast notes |
|---|---|---|---|
| `emerald` Sundarbans Emerald | `#006A4E` | Primary actions, nav highlights | White text 6.6:1 ✓ |
| `crimson` Jamdani Crimson | `#F42A41` | SOS, urgent, brand accent | White text 4.0:1: use for **large/bold text only** (≥ 18.7px bold); `crimson-700 #C21830` (6.1:1) for small text |
| `terracotta` | `#C45B3B` | Heritage, warm accents | White text 4.3:1: large text only; `terracotta-700 #A8452B` (5.9:1) for small text |
| `paper` Warm Paper | `#F8F7F4` | Page background | Slate Ink on paper 16.7:1 ✓ |
| `ink` Slate Ink | `#0F172A` | Body text, dark surfaces | — |
| `gold` (cards, Golden Bengal) | `#D4A017` | Highlights on dark | On Slate Ink 7.5:1 ✓ |

Dark mode swaps `paper`/`ink` and keeps emerald and crimson at the same hue with lightness adjusted for 4.5:1.

### Type

- **Inter** for Latin, **Noto Sans Bengali** for Bangla, loaded with `next/font` and `font-display: swap`. The CSS stack is `Inter, "Noto Sans Bengali", system-ui, sans-serif` so mixed-script strings render correctly.
- Bangla needs more line height: body `1.7` in `bn`, `1.55` in `en`. Headings `1.25` / `1.15`.
- Scale (rem): 0.75 · 0.875 · 1 · 1.125 · 1.25 · 1.5 · 2 · 2.5 · 3.5.
- Never set Bangla in all-caps styles or tight letter-spacing (it breaks matras).

### Surfaces and motion

- **Bento cards**: radius 24px, 1px border `ink/6%`, white background, hover lift 2px.
- **Glass**: used only on nav, sheets and overlays over imagery (`bg-white/70` + `backdrop-blur-xl`), never for body text blocks.
- Motion: 150–250ms ease-out; respects `prefers-reduced-motion`.

### Imagery

Every image comes from `media_assets`: `<picture>` with AVIF then WebP sources, `srcset` from the stored variants (640/1280/1920/2400), BlurHash background while loading, and a visible credit line (photographer, licence, source) on hover/tap. No placeholder images ship to production; if a subject has no media row, the layout uses a typographic tile in the district's colour instead of a broken image.

## Accessibility and performance targets

- WCAG 2.2 AA. All interactive elements keyboard reachable with a visible focus ring (`emerald` 2px + 2px offset).
- `lang="bn"` / `lang="en"` set on `<html>` and on mixed-language spans so screen readers switch voices.
- Core Web Vitals on a mid-range Android over 4G: LCP < 2.5s, INP < 200ms, CLS < 0.1. Bottom tab bar and SOS are server-rendered.
- Works at 360px wide (common Android width in Bangladesh).

## Phase 3 component inventory

`AppShell`, `TopNav`, `BottomTabBar`, `BentoLauncher`, `CommandSearch`, `LocaleToggle`, `SosButton` + `SosSheet`, `DivisionDistrictPicker`, `CountryCityPicker`, `MediaImage` (AVIF/WebP + BlurHash + credit), `PlaceCard`, `DistrictHero`, `TrendCounter`, `VolunteerWallGrid`, `CardStudio` (canvas), `ShareBar`, `ZakatCalculator`, `DonationSheet`, `TourBuilder`, `BudgetMeter`, `PermitAlert`, `LostFoundBoard`, `ContactRelayDialog`, `CitationList`.
