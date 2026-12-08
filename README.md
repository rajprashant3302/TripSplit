# TripSplit

![Engine Coverage](https://img.shields.io/badge/engine_coverage-99.4%25-047857)
![Overall Line Coverage](https://img.shields.io/badge/line_coverage-82.3%25-047857)
![Vitest](https://img.shields.io/badge/unit_%26_component_tests-146_passing-4F46E5)
![WCAG 2.2 AA](https://img.shields.io/badge/accessibility-WCAG_2.2_AA-047857)

> **Plan multi-stop trips together. Split shared bills to the exact paisa. Settle cleanly with minimal UPI transfers.**

Group trips usually fall apart across three disconnected tools: a notes doc or chat thread for the route, a generic spreadsheet or bill-splitter that fails when someone joins on Day 4 or leaves early, and awkward end-of-trip rounding arguments over WhatsApp. **TripSplit** unifies a collaborative multi-stop route planner (with live map, travel modes, and drag-and-drop stops), a date-aware integer-paise expense engine, realtime presence and conflict detection, analytics, and one-tap UPI / QR settlement inside a mobile-first PWA.

- **Live App URL:** `<ADD_VERCEL_PRODUCTION_URL>`
- **Demo Video (2-min walkthrough):** `<ADD_DEMO_VIDEO_URL>`
- **Health Check Endpoint:** `GET /api/health`

---

## Quick Evaluator Guide

> **Click `Try the live demo`** on the home screen (or navigate directly to `/demo`).

Each visitor automatically receives an isolated, private copy of two seeded trips as **Aman (Admin)** so parallel evaluators never overwrite each other:

1. **Rajasthan Trip (Day 1–6):** `Delhi → Jaipur → Ajmer → Pushkar → Udaipur → Kumbhalgarh → Ranakpur → Delhi (Return)` showcasing all **6 travel modes** (`train`, `car`, `bus`, `bike`, `walk`, `flight`), all **6 expense categories** (`stay`, `food`, `transport`, `activities`, `shopping`, `other`), planned fixed stay (`₹9,000`), actual expenses across equal/uneven paisa rounding (`₹1,000`) & custom exact splits (`₹3,500`, `₹2,600`), late-joiner **Neha (Joined Day 4)**, early-leaver **Karan (Left Day 5)** with post-leave exclusion + **Admin override** (`forced: true`), and an interactive floating **Demo guide** that automatically checks off steps 1–6.
2. **Cycle Test:** A 3-person circular-debt trip (`Aman → Bhavna → Charan → Aman`, `₹1,000` each) demonstrating that `engine.simplifyDebts` cancels cycles down to **0 transfers** instead of 3.

Use the **Reset demo** button in the top bar or Demo guide at any time to restore a clean Day 1–6 state.

---

## Feature Checklist

### Core Features (Working on Deployed Site)

- [x] **Guest & Email Authentication:** Frictionless guest room access via Supabase Anonymous Sign-Ins or full Email/Password auth ([app/auth/page.tsx](file:///home/rajpr/tripsplit/app/auth/page.tsx))
- [x] **3-Step Trip Wizard & Invite Join:** Currency search, date pickers, auto-coordinates, 6-character code, share link & QR preview ([app/new/page.tsx](file:///home/rajpr/tripsplit/app/new/page.tsx), [app/join/[code]/page.tsx](file:///home/rajpr/tripsplit/app/join/[code]/page.tsx))
- [x] **Collaborative Route Timeline & Leaflet Map:** Drag-and-drop & keyboard reordering (`@dnd-kit` + Move Up/Down), fractional positioning + auto-rebalance, travel mode chips (`car`, `bus`, `train`, `flight`, `bike`, `walk`), Nominatim geocoding, and OpenStreetMap + curved flight-arc map ([app/trip/[id]/route/page.tsx](file:///home/rajpr/tripsplit/app/trip/[id]/route/page.tsx))
- [x] **Date-Aware Expense Composer (`/lib/engine`):** Mobile custom numeric keypad, equal & exact splits, planned fixed costs card, eligibility badges (`Joined Day 4`), admin force-include override badge, idempotent UUID + transactional server verification (`/api/expenses`) ([components/expenses/expense-composer.tsx](file:///home/rajpr/tripsplit/components/expenses/expense-composer.tsx))
- [x] **Balances & Why-Balance Ledger:** Diverging bars, count-up `AnimatedMoney`, `"Why this balance?"` drilldown (`Paid - Consumed = Net`), and `"If everyone settled now"` preview ([app/trip/[id]/balances/page.tsx](file:///home/rajpr/tripsplit/app/trip/[id]/balances/page.tsx))
- [x] **Realtime Sync & Optimistic Locking:** Live presence dots, `"<name> is editing"` indicator, live activity feed, disconnect `Reconnecting...` pill + 30s polling fallback, versioned updates (`version`), and `ConflictToast` side-by-side diff ([lib/queries/use-trip-realtime.ts](file:///home/rajpr/tripsplit/lib/queries/use-trip-realtime.ts), [lib/supabase/versioned-update.ts](file:///home/rajpr/tripsplit/lib/supabase/versioned-update.ts))

### Extras (Working on Deployed Site)

- [x] **Close Trip & Analysis Report:** Pre-close checklist (missing UPI, forced includes, unsettled planned costs), frozen trip lock, dynamically loaded Recharts breakdown (category donut, daily spend area, paid vs consumed bars), CSV export, and print/PDF stylesheet ([app/trip/[id]/report/page.tsx](file:///home/rajpr/tripsplit/app/trip/[id]/report/page.tsx))
- [x] **Settlements, UPI QR & Trip Wrapped:** Greedy vs DP Optimal debt simplification toggle, `upi://pay` deep links + QR modal, realtime `"Mark as paid"` + confetti, animated SVG settlement graph, and swipeable **Trip Wrapped** story export + WhatsApp summary ([app/trip/[id]/settle/page.tsx](file:///home/rajpr/tripsplit/app/trip/[id]/settle/page.tsx), [app/trip/[id]/wrapped/page.tsx](file:///home/rajpr/tripsplit/app/trip/[id]/wrapped/page.tsx))
- [x] **Feature-Flagged AI Helpers:** Server-side Gemini stop suggestions (`/api/suggest` with static Indian city fallbacks, 6s timeout, rate limit & LRU cache) and regex-first NLP expense pre-fill (`/api/parse-expense`) ([lib/ai/nlp-expense-parser.ts](file:///home/rajpr/tripsplit/lib/ai/nlp-expense-parser.ts))
- [x] **Animated Trip Movie (`/trip/[id]/movie`):** Pure-SVG `1600x900` equirectangular map story compiler ([buildTimeline.ts](file:///home/rajpr/tripsplit/lib/movie/buildTimeline.ts)) and single-rAF player ([TripMovie.tsx](file:///home/rajpr/tripsplit/components/movie/TripMovie.tsx)) with easing camera pans, rotated vector vehicles (`getPointAtLength`), flight shadow arcs, offline `@dicebear/core` `adventurer` avatars, animated dining/hotel/ride/ticket/shopping/join/leave/circle-settlement scenes, `1x`/`2x` scrubber, optional soft music, and `MediaRecorder` WebM `"Save video"` export.
- [x] **One-Click Private Demo & PWA Offline Read:** `createDemoTrip()` server action + 6-step auto-checking Demo guide, web manifest (`#4F46E5`), service worker + last-opened trip local snapshot offline read, dark mode, screen-reader currency words, and OpenGraph image ([app/demo/page.tsx](file:///home/rajpr/tripsplit/app/demo/page.tsx), [app/manifest.ts](file:///home/rajpr/tripsplit/app/manifest.ts), [public/sw.js](file:///home/rajpr/tripsplit/public/sw.js))

---

## Architecture Diagram

```mermaid
flowchart TB
  subgraph Client["Browser / Installable PWA"]
    UI["Next.js App Router Pages<br/>Overview · Route · Expenses · Balances · People · Report · Settle · Wrapped"]
    Engine["Pure /lib/engine<br/>(Zero-float integer paise math, DP & greedy debt solver)"]
    RQ["TanStack Query + LocalStorage Offline Snapshot"]
    MapCharts["Dynamic Chunks (ssr: false)<br/>Leaflet Map · Recharts"]
    SW["Service Worker (/sw.js)<br/>Nav cache + offline fallback"]
  end

  subgraph Server["Next.js Server (Vercel)"]
    SA["Server Action: createDemoTrip()"]
    ExpAPI["POST /api/expenses<br/>(Re-runs engine.buildShares)"]
    AiAPI["POST /api/suggest & /api/parse-expense<br/>(Feature-flagged, rate-limited, Gemini + fallback)"]
    Health["GET /api/health"]
  end

  subgraph DB["Supabase Platform"]
    Auth["Supabase Auth (Email + Anonymous Guest)"]
    PG["PostgreSQL + RLS + Deferred Triggers<br/>(001–009 migrations & transactional RPCs)"]
    RT["Supabase Realtime (Postgres Changes + Presence)"]
  end

  UI --> Engine
  UI --> RQ
  UI --> MapCharts
  UI -->|Mutation| ExpAPI
  UI -->|AI enabled| AiAPI
  UI -->|Demo launch/reset| SA
  ExpAPI --> Engine
  ExpAPI --> PG
  SA --> Auth
  SA -->|seed_demo_trips RPC| PG
  RQ <-->|Queries & RPCs| PG
  RQ <-->|Live invalidation| RT
  Health --> Auth
```

---

## Tech Stack

- **Framework:** Next.js 14 (App Router, Server Actions, Route Handlers, TypeScript strict + `noUncheckedIndexedAccess`)
- **Styling & UI:** Tailwind CSS v3, Radix UI primitives (`dialog`, `dropdown-menu`, `popover`, `select`, `switch`, `tabs`), `vaul` bottom drawer, `framer-motion` (`MotionConfig reducedMotion="user"`), Lucide icons
- **State & Realtime:** `@tanstack/react-query`, Supabase SSR + Realtime (Postgres Changes + Presence)
- **Database:** Supabase PostgreSQL with Row-Level Security, deferrable share-sum triggers, and PL/pgSQL transactional RPCs
- **Maps & Charts:** Leaflet + OpenStreetMap + Nominatim geocoding, Recharts (code-split via `next/dynamic`)
- **Validation & Testing:** Zod, Vitest, React Testing Library, `fast-check` property-based tests, Prettier, ESLint

---

## Deploy in 5 Minutes

### 1. Create & Configure Supabase Project

1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Under **Authentication → Providers**, enable **Email** and **Anonymous Sign-Ins** (required for zero-friction guest rooms and the one-click live demo).
3. Open **SQL Editor → New Query** and execute migrations `001` through `009` in order from [supabase/migrations/](file:///home/rajpr/tripsplit/supabase/migrations):
   - `001_init.sql` (schema, RLS, triggers, Realtime publication, base RPCs)
   - `002_trip_preview_and_admin_rpcs.sql`
   - `003_grants_for_authenticated.sql`
   - `004_fix_generate_join_code.sql`
   - `005_fix_users_empty_email.sql`
   - `006_expense_transaction_rpcs.sql`
   - `007_settlements_realtime_and_mark_paid.sql`
   - `008_sync_upi_to_members.sql`
   - `009_demo_trips_rpc.sql`

### 2. Deploy to Vercel

1. Import this GitHub repository into **Vercel**.
2. Framework preset: **Next.js** (root directory `./`).
3. Set the Vercel environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - `NEXT_PUBLIC_APP_URL` (your `https://<project>.vercel.app` domain)
   - Optional AI: `NEXT_PUBLIC_ENABLE_AI=true` and `GEMINI_API_KEY=<your-key>`
4. Click **Deploy**, then open `/api/health` to verify `{ "ok": true, "status": "healthy" }`.

---

## Local Setup & Seed Script

```bash
git clone <YOUR_REPO_URL> tripsplit
cd tripsplit
npm install
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local

npm run dev
```

Open `http://localhost:3000` and click **Try the live demo** (or run the CLI demo seed / reset helpers once migrations `001`–`009` are applied):

```bash
npm run demo:seed   # creates private Rajasthan Trip + Cycle Test for an anon Aman user
npm run demo:reset  # resets that user's demo trips back to Day 1-6 baseline
```

---

## Environment Variables

| Variable                               | Required    | Exposure                    | Purpose                                                                                                  |
| :------------------------------------- | :---------- | :-------------------------- | :------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes         | Public (Client & Server)    | Supabase project URL                                                                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes*        | Public (Client & Server)    | Supabase publishable key                                                                                 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`        | Fallback*   | Public (Client & Server)    | Legacy alias if publishable key is omitted                                                               |
| `NEXT_PUBLIC_APP_URL`                  | Recommended | Public (Server Metadata)    | Canonical URL for OpenGraph & share links (defaults to `http://localhost:3000`)                          |
| `NEXT_PUBLIC_ENABLE_AI`                | Optional    | Public (`"true"`/`"false"`) | Enables `"Ideas for this stop"` and NLP Quick Add UI (default disabled)                                  |
| `ENABLE_AI`                            | Optional    | Server only                 | Server-side override enabling `/api/suggest` & `/api/parse-expense`                                      |
| `GEMINI_API_KEY`                       | Optional    | Server only (Secret)        | Google Gemini API key; if omitted while AI is enabled, curated static fallbacks & regex parsing are used |
| `GEMINI_MODEL`                         | Optional    | Server only                 | Override Gemini model (defaults to `gemini-2.0-flash`)                                                   |

\* Either `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` must be set.

---

## Financial Engine & Domain Logic (`/lib/engine`)

All monetary calculations use **integer minor units (paise, `1 INR = 100 paise`)** with zero floating-point arithmetic.

### Late-Joiner & Leaver Eligibility

- Every trip has an IANA timezone (default `Asia/Kolkata`). An **actual** expense timestamp (`spentAt`) maps to its calendar day via `toCalendarDay(spentAt, timeZone)`.
- `isEligible(member, spentAt, timeZone)` permits a member iff `joinedDay <= expenseDay` and (`leftAt` is null or `spentAt < leftAt`).
- For example, **Neha** joined on **Day 4** in the Rajasthan demo: Day 2 `Dinner` and Day 3 `Ajmer lunch` gray out Neha (`Joined Day 4`).
- Non-admins cannot include ineligible members in actual expenses; trip admins may force-include them (`forced: true`), visibly tagged **Admin override** in expenses, balances, and close-trip checks.
- **Planned** fixed costs (`kind = "planned"`) skip join/leave restrictions so upfront bookings can be allocated explicitly without affecting live balances.

### Integer-Paise Rounding

- `splitEqual(totalMinor, memberIds, seed)` computes `base = Math.floor(totalMinor / n)` and `remainder = totalMinor % n`.
- Rather than always charging the first person alphabetically, leftover `remainder` paise (`1 paisa` each) rotate across sorted member IDs starting at `hashSeed(expense.id) % n` (FNV-1a hash), guaranteeing `sum(shares) === totalMinor`.

### Debt Simplification — Rajasthan Worked Example

From the seeded **Rajasthan Trip** (`Jaipur hotel` ₹9,000 is `kind = 'planned'`, so it appears under Fixed Costs and is excluded from live net settlements):

| Actual Expense                                    | Day   | Category     | Paid By |             Total | Shares                                                                  |
| :------------------------------------------------ | :---- | :----------- | :------ | ----------------: | :---------------------------------------------------------------------- |
| Dinner                                            | Day 2 | `food`       | Riya    | ₹2,400 (`240000`) | Aman ₹800, Riya ₹800, Karan ₹800                                        |
| Ajmer lunch (uneven 3-way)                        | Day 3 | `food`       | Aman    | ₹1,000 (`100000`) | Aman ₹333.33 (`33333`), Riya ₹333.33 (`33333`), Karan ₹333.34 (`33334`) |
| Jaipur–Pushkar cab (exact)                        | Day 3 | `transport`  | Aman    | ₹3,500 (`350000`) | Aman ₹1,500, Riya ₹1,200, Karan ₹800                                    |
| Scooter (4 people incl. Neha)                     | Day 4 | `transport`  | Karan   | ₹1,200 (`120000`) | Aman ₹300, Riya ₹300, Karan ₹300, Neha ₹300                             |
| Lake Pichola boat & fort tickets                  | Day 4 | `activities` | Neha    | ₹2,800 (`280000`) | Aman ₹700, Riya ₹700, Karan ₹700, Neha ₹700                             |
| Rajasthani handicrafts & silver (exact)           | Day 5 | `shopping`   | Riya    | ₹2,600 (`260000`) | Aman ₹600, Riya ₹1,100, Karan ₹400, Neha ₹500                           |
| Medical kit, water & tips (post-Karan leave)      | Day 6 | `other`      | Neha    |    ₹900 (`90000`) | Aman ₹300, Riya ₹300, Neha ₹300 (Karan left Day 5)                      |
| Group photo prints & keepsake (`forced` override) | Day 6 | `other`      | Aman    | ₹1,200 (`120000`) | Aman ₹300, Riya ₹300, Karan ₹300 (`Admin override`), Neha ₹300          |

Resulting member ledger (`Total Actual = ₹15,600.00` = `1560000` paise):

- **Neha:** Paid `₹3,700.00` (`370000`) − Consumed `₹2,100.00` (`210000`) = **`+₹1,600.00`** (`+160000`, owed)
- **Aman:** Paid `₹5,700.00` (`570000`) − Consumed `₹4,833.33` (`483333`) = **`+₹866.67`** (`+86667`, owed)
- **Riya:** Paid `₹5,000.00` (`500000`) − Consumed `₹5,033.33` (`503333`) = **`-₹33.33`** (`-3333`, owes)
- **Karan:** Paid `₹1,200.00` (`120000`) − Consumed `₹3,633.34` (`363334`) = **`-₹2,433.34`** (`-243334`, owes)

Invariant sum: `+160000 + 86667 - 3333 - 243334 = 0`. `simplifyDebts` resolves all balances in **3 transfers** (`Karan → Neha ₹1,600.00`, `Karan → Aman ₹833.34`, `Riya → Aman ₹33.33`). When `n <= 12`, `simplifyDebtsOptimal` uses bitmask dynamic programming to cancel independent zero-sum cycles (proven in **Cycle Test**, where `Aman → Bhavna → Charan → Aman` yields **0 transfers** instead of 3).

---

## Concurrency & Realtime Strategy

- **Optimistic Version Locking (`version`):** Editable rows in `stops` and `expenses` carry an integer `version`. All edits go through `updateWithVersion` ([versioned-update.ts](file:///home/rajpr/tripsplit/lib/supabase/versioned-update.ts)) or `update_expense_with_shares` RPC (`WHERE version = expected_version`), returning `409 Conflict` / `ConflictError` on stale writes.
- **Side-by-Side Diff Resolution:** On conflict, **ConflictToast** reloads the canonical server row and opens [conflict-diff-dialog.tsx](file:///home/rajpr/tripsplit/components/trips/conflict-diff-dialog.tsx) comparing _Your edits_ vs _Their latest_.
- **Fractional Stop Positioning:** Drag-and-drop and keyboard moves update only the moved stop's `position` midpoint; `rebalance_stops` re-spaces positions whenever gaps tighten below threshold.
- **Resilient Sync:** Subscribes to Supabase Postgres Changes + Presence (`online` dots & active editor badges), refetches on window focus/reconnect, and drops into a 30s polling fallback with a `Reconnecting...` pill if the socket stays disconnected for 10s. Detailed test steps live in [docs/concurrency.md](file:///home/rajpr/tripsplit/docs/concurrency.md).

---

## Testing Summary

Run all checks locally:

```bash
npm run format:check  # Prettier formatting verification
npm run lint          # Strict ESLint (--max-warnings=0, no any / console.log / empty catch)
npm run typecheck     # tsc --noEmit (strict, noUncheckedIndexedAccess, noImplicitReturns)
npm run test:coverage # vitest run --coverage (26 test files, 146 unit, property, component & regression tests)
npm run test:e2e      # Playwright Rajasthan E2E + @axe-core/playwright WCAG 2.2 AA audit
```

Measured Vitest v8 coverage summary:

- **`/lib/engine`:** **98.63% Statements · 88.80% Branches · 100% Functions · 99.43% Lines**
- **Overall (`lib/`, `hooks/`, `app/api/`, tested `components/`):** **79.45% Statements · 63.48% Branches · 77.31% Functions · 82.27% Lines**
- **`fast-check` Property Invariants:** equal split paise conservation, zero-sum net balances, `<= n - 1` transfers, optimal `<=` greedy transfers, and **eligibility monotonicity** (joining later never adds earlier expenses).
- **Testing Library UI Suites:** `ExpenseComposer` (late-joiner lock/greying, live Exact-split remaining counter, Save disabled until `₹0`, double-click guard, mobile keypad, NLP fill), Route timeline (`LegConnector` travel mode change + midpoint stop insertion, `StopEditorSheet` Nominatim debounce + double-click guard, `SortableStopCard`), and `ui-kit`.
- **Hostile & Bug Regression Tests:** `/api/expenses` returning `403` when non-admins submit ineligible members or mutate closed trips, `409` OCC conflicts on PATCH/DELETE, `rebalanceStopsInDb` surfacing DB/version errors cleanly, and idempotent client/API handling.
- **Playwright E2E & Axe Audit (`e2e/rajasthan.spec.ts`, `e2e/a11y.spec.ts`):** Automated CI workflows testing the end-to-end Rajasthan trip flow and `@axe-core/playwright` WCAG 2.2 AA scans in light & dark themes.

---

## Accessibility Statement (WCAG 2.2 AA)

TripSplit targets **WCAG 2.2 Level AA** across light and dark themes:

- **Landmarks & Navigation:** Every route provides a keyboard-focusable **"Skip to main content"** link (`#main-content`), semantic `<header>`, `<nav>`, `<main>`, and `<footer>` landmarks, a single `<h1>` heading per page, and ordered heading levels.
- **Keyboard & Focus Management:** All interactive controls preserve visible `:focus-visible` outlines, dialogs/drawers/sheets trap and restore focus (Radix UI / Vaul), and route stops can be reordered via keyboard (`@dnd-kit` `KeyboardSensor` + accessible Move Up/Down buttons) with live **`aria-live="polite"`** announcements (`Moved <stop> from position X to position Y`).
- **Forms, Icons & Charts:** Form inputs link validation alerts via `aria-invalid` and `aria-describedby` (`role="alert"`), icon-only controls include explicit `aria-label` descriptions, semantic statuses pair icons/text alongside colour, and every Recharts chart (`CategoryDonutChart`, `DailySpendAreaChart`, `PaidVsConsumedBarChart`) and `SettlementGraph` provides a screen-reader `<table>` text alternative.
- **Spoken Currency, Contrast & Motion:** All `Money` and `AnimatedMoney` amounts expose full Indian-English words via `aria-label` (`paiseToSpokenWords`). Light and dark design tokens are tuned for `>= 4.5:1` text contrast and `>= 3:1` UI contrast, interactive buttons maintain `>= 44px` touch targets, `overflow-x: clip` prevents horizontal scrolling at 200% zoom, and `prefers-reduced-motion` disables non-essential motion across Framer Motion stages and CSS animations.

---

## Declared Third-Party Libraries & Documentation

All packages are open-source libraries declared in [package.json](file:///home/rajpr/tripsplit/package.json): `next`, `react`, `@supabase/supabase-js`, `@supabase/ssr`, `@tanstack/react-query`, `tailwindcss`, `tailwindcss-animate`, `class-variance-authority`, `clsx`, `tailwind-merge`, Radix UI primitives, `vaul`, `framer-motion`, `@dicebear/core` + `@dicebear/collection`, `@dnd-kit/core`, `@dnd-kit/sortable`, `leaflet` (OpenStreetMap tiles & Nominatim search), `recharts`, `qrcode.react`, `html-to-image`, `canvas-confetti`, `date-fns`, `lucide-react`, `sonner`, `zod`, `vitest`, `@testing-library/react`, `fast-check`. No pre-built app templates or commercial boilerplates were used.

Royalty-free media asset declaration:

- [public/audio/trip-theme.wav](file:///home/rajpr/tripsplit/public/audio/trip-theme.wav): Original 4-second C-major pentatonic ambient synth chime loop generated procedurally via Node PCM synthesis (CC0 / royalty-free) for optional Trip Movie background audio.

Further project documentation:

- [docs/architecture.md](file:///home/rajpr/tripsplit/docs/architecture.md)
- [docs/QA.md](file:///home/rajpr/tripsplit/docs/QA.md)
- [docs/demo-script.md](file:///home/rajpr/tripsplit/docs/demo-script.md)
- [docs/concurrency.md](file:///home/rajpr/tripsplit/docs/concurrency.md)

---

## Known Limitations

- **External Geocoding / Tiles:** Map tiles rely on OpenStreetMap (`tile.openstreetmap.org`) and place search relies on Nominatim; the route timeline stays fully interactive and degrades gracefully to a friendly `"Map unavailable"` state if tiles fail.
- **Database Schema Bootstrap:** Migrations `001`–`009` must be applied once to the Supabase PostgreSQL instance (including Anonymous Auth enabled) before runtime creation/demo flows operate.
- **UPI Deep Links:** `upi://pay?...` links launch installed UPI apps on mobile devices; desktop browsers still support scanning the generated UPI QR modal or copying the amount/VPA.
- **Offline Scope:** The service worker and localStorage cache provide offline _read_ access to the last opened trip snapshot; creating or editing expenses requires connectivity.

---

## Screenshots

|      Home & Live Demo Hub       |  Route Map & Drag Timeline   |
| :-----------------------------: | :--------------------------: |
| `<ADD_SCREENSHOT_HOME_OR_DEMO>` | `<ADD_SCREENSHOT_ROUTE_MAP>` |

| Quick-Add Composer & Eligibility | Balances, Settle UPI QR & Wrapped |
| :------------------------------: | :-------------------------------: |
|   `<ADD_SCREENSHOT_EXPENSES>`    | `<ADD_SCREENSHOT_SETTLE_WRAPPED>` |

### Animated Trip Movie Preview (`/trip/[id]/movie`)

![TripSplit Animated Trip Movie Preview](public/images/trip-movie-preview.svg)

---

## Credits

Built as a full-stack collaborative travel finance workspace with Next.js 14, Supabase, Leaflet/OpenStreetMap, Recharts, and deterministic integer-paise algorithms.
