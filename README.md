<div align="center">

# TripSplit

### Plan the trip. Split the cost. Skip the arguments.

**Multi-stop group trip planner · integer-paise expense engine · minimal UPI settlement**

[![Live Demo](https://img.shields.io/badge/Live_Demo-trip--split--gold.vercel.app-4F46E5?style=for-the-badge&logo=vercel&logoColor=white)](https://trip-split-gold.vercel.app/)
[![Try Demo](https://img.shields.io/badge/Try_the_live_demo-no_sign--up-FF6B4A?style=for-the-badge)](https://trip-split-gold.vercel.app/demo)

![Next.js](https://img.shields.io/badge/Next.js_14-000000?logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript_strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Tests](https://img.shields.io/badge/tests-151_passing-10B981)
![Engine Coverage](https://img.shields.io/badge/engine_coverage-99.4%25-047857)
![Overall Line Coverage](https://img.shields.io/badge/line_coverage-82.6%25-047857)
![WCAG 2.2 AA](https://img.shields.io/badge/accessibility-WCAG_2.2_AA-047857)
![PWA](https://img.shields.io/badge/PWA-offline_read-4F46E5)

Built for **GDG IIT Patna × Hack2Skill** · Problem Statement 1: _TripSplit_

</div>

---

## Quick Links

|                        |                                                                                                                                                                                           |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Live app**           | https://trip-split-gold.vercel.app/                                                                                                                                                       |
| **One-click demo**     | https://trip-split-gold.vercel.app/demo                                                                                                                                                   |
| **Demo video (2 min)** | `<ADD_DEMO_VIDEO_URL>`                                                                                                                                                                    |
| **Health check**       | https://trip-split-gold.vercel.app/api/health                                                                                                                                             |
| **Design system**      | https://trip-split-gold.vercel.app/design                                                                                                                                                 |
| **Docs**               | [Architecture](./docs/architecture.md) · [QA report](./docs/QA.md) · [Concurrency tests](./docs/concurrency.md) · [Demo script](./docs/demo-script.md) · [Security policy](./SECURITY.md) |

## Table of Contents

1. [Evaluator Quick Start](#evaluator-quick-start-60-seconds)
2. [Screenshots](#screenshots)
3. [The Problem](#the-problem)
4. [Brief Compliance Matrix](#brief-compliance-matrix)
5. [Edge Cases from Section 5](#edge-cases-from-section-5)
6. [Features](#features)
7. [Architecture](#architecture)
8. [Financial Engine and Domain Logic](#financial-engine-and-domain-logic)
9. [Concurrency and Realtime](#concurrency-and-realtime)
10. [Security and Privacy](#security-and-privacy)
11. [Accessibility and Performance](#accessibility-and-performance)
12. [Tech Stack](#tech-stack)
13. [Setup, Environment and Deployment](#setup-environment-and-deployment)
14. [Testing](#testing)
15. [Project Structure](#project-structure)
16. [Declared Libraries and Assets](#declared-libraries-and-assets)
17. [Known Limitations and Roadmap](#known-limitations-and-roadmap)
18. [Credits](#credits)

---

## Evaluator Quick Start (60 seconds)

> **1.** Open **https://trip-split-gold.vercel.app/** and click **Try the live demo** (or go straight to [`/demo`](https://trip-split-gold.vercel.app/demo)).
> **2.** You are signed in automatically as **Aman (Admin)**. No account needed.

Every visitor gets an **isolated, private copy** of two seeded trips, so parallel evaluators never overwrite each other. Use **Reset demo** (top bar or Demo guide) to restore the clean baseline at any time.

| Seeded trip                                                                                                   | What it demonstrates                                                                                                                                                                                                                                                                                                                                    |
| :------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Rajasthan Trip** (Day 1-6)<br>`Delhi → Jaipur → Ajmer → Pushkar → Udaipur → Kumbhalgarh → Ranakpur → Delhi` | All **6 travel modes** (train, car, bus, bike, walk, flight) · all **6 expense categories** · planned fixed stay (₹9,000) · uneven paisa rounding (₹1,000 ÷ 3) · exact splits (₹3,500, ₹2,600) · late joiner **Neha** (Day 4) · early leaver **Karan** (Day 5) · **Admin override** (`forced: true`) · floating **Demo guide** that ticks off steps 1-6 |
| **Cycle Test**                                                                                                | Circular debt `Aman → Bhavna → Charan → Aman` (₹1,000 each) collapses to **0 transfers** instead of 3                                                                                                                                                                                                                                                   |

### Try the hidden-test scenarios yourself

| Do this                                          | You should see                                                                                              |
| :----------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| Open **Expenses → +**, pick a date on Day 2      | **Neha is greyed out** with a `Joined Day 4` badge; non-admins cannot include her                           |
| Pick a Day 6 date                                | **Karan is greyed out** (`Left Day 5`)                                                                      |
| Tap the greyed person as Admin                   | Included with an **Admin override** badge                                                                   |
| Add ₹1,000 split equally among 3                 | Shares of ₹333.33 / ₹333.33 / ₹333.34, sum exactly ₹1,000                                                   |
| **Route → Add stop here** between two stops      | Order and legs update for everyone, new legs inherit a mode                                                 |
| Tap a leg's mode chip and change it              | Saved on that leg and shown to all members                                                                  |
| Open the same trip on a second device, edit both | Realtime sync; stale save opens the **conflict diff** instead of losing data                                |
| **Balances → tap a person**                      | _Why this balance?_ lists every expense behind the number                                                   |
| **Close trip**                                   | Totals, per-person spend, category donut, day-wise trend, paid vs consumed, and the minimal settlement plan |
| Open **Cycle Test** and close it                 | **0 transfers**                                                                                             |

---

## Screenshots

<!-- Replace each placeholder with a real image in /public/images and keep alt text. -->

| Home and live demo hub  | Route map and drag timeline  |
| :---------------------: | :--------------------------: |
| `<ADD_SCREENSHOT_HOME>` | `<ADD_SCREENSHOT_ROUTE_MAP>` |

| Quick-add composer and eligibility badges | Balances and "Why this balance?" |
| :---------------------------------------: | :------------------------------: |
|        `<ADD_SCREENSHOT_EXPENSES>`        |   `<ADD_SCREENSHOT_BALANCES>`    |

|  Closing report (charts)  | Settlement with UPI QR and Trip Wrapped |
| :-----------------------: | :-------------------------------------: |
| `<ADD_SCREENSHOT_REPORT>` |    `<ADD_SCREENSHOT_SETTLE_WRAPPED>`    |

**Animated Trip Movie** (`/trip/[id]/movie`)

![TripSplit animated Trip Movie preview](public/images/trip-movie-preview.svg)

---

## The Problem

Group trips fall apart across three disconnected tools: a chat thread for the route, a generic bill-splitter that breaks when someone joins on Day 4 or leaves early, and an awkward rounding argument over WhatsApp at the end.

**TripSplit** puts it in one mobile-first PWA:

- a collaborative **multi-stop route** with travel mode per leg, a live map and drag-and-drop stops
- a **date-aware expense engine** in integer paise, so late joiners and early leavers are charged fairly
- **realtime sync**, presence and conflict detection, so two people can edit safely
- an **end-of-trip analysis** and a **minimal-transfer settlement** with one-tap UPI links and QR codes

> **Design principle:** all money logic is deterministic, pure TypeScript in [`/lib/engine`](./lib/engine). No LLM ever touches an amount. AI features only suggest places or pre-fill a form that the user confirms.

---

## Brief Compliance Matrix

Every Section 4 requirement of the problem statement and where it lives.

| Req.    | Requirement                                                                      | Implementation                                                                                                                                                           |
| :------ | :------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4.1.1   | Create trip: name, origin, destination, dates, currency                          | 3-step wizard with currency search and date pickers, [`app/new/page.tsx`](./app/new/page.tsx)                                                                            |
| 4.1.2   | Invite by link or code                                                           | 6-character join code, share link and QR preview, [`app/join/[code]`](./app/join/%5Bcode%5D/page.tsx)                                                                    |
| 4.1.3   | Join anytime, join time recorded                                                 | `joined_at` stamped server-side on join                                                                                                                                  |
| 4.1.4   | Mark left / inactive                                                             | Admin sets `left_at` (now or custom time) in the People tab; excluded from later expenses                                                                                |
| 4.1.5   | Admin and Member roles                                                           | Role-gated UI, enforced again by RLS and server checks                                                                                                                   |
| 4.1.6   | Same data for everyone                                                           | Supabase Realtime + refetch on focus + 30 s polling fallback                                                                                                             |
| 4.2.1-2 | Origin, destination, any stops; add, remove, edit, reorder, insert in the middle | Fractional positioning with auto-rebalance; drag-and-drop and keyboard reordering with `aria-live` announcements, [`route/page.tsx`](./app/trip/%5Bid%5D/route/page.tsx) |
| 4.2.3   | Mode per leg: car/cab, bus, train, flight, bike, walk                            | Mode chips on every leg; new legs inherit the neighbour's mode                                                                                                           |
| 4.2.4   | Arrival/departure, stay duration, notes                                          | Stop editor with date-times, duration and notes                                                                                                                          |
| 4.2.5   | Shared route, visible to all                                                     | Realtime invalidation of the stops query                                                                                                                                 |
| 4.3.1-2 | Expense fields; equal and exact splits                                           | Quick-add composer with numeric keypad, [`expense-composer.tsx`](./components/expenses/expense-composer.tsx)                                                             |
| 4.3.3   | Late-joiner and early-leaver rule, admin override                                | `isEligible()` in the engine, eligibility badges, `forced: true` override (`403` for non-admins on server)                                                               |
| 4.3.4   | Fixed costs entered up front                                                     | **Planned** expenses with an explicit participant list, shown in a Fixed Costs card                                                                                      |
| 4.3.5   | Rounding sums exactly                                                            | Largest-remainder rounding plus a deferred DB trigger asserting `SUM(shares) = total`                                                                                    |
| 4.4     | Live running balances                                                            | Balances tab with diverging bars and _Why this balance?_ drill-down                                                                                                      |
| 4.5     | Closing analysis and settlement                                                  | Report: totals, per-person spend, category donut, day-wise area chart, paid vs consumed, minimal settlement                                                              |
| 4.6     | Responsive UI, loading/empty/error states, quick entry                           | Mobile-first design system; skeleton, empty and error states on every route                                                                                              |
| 4.7     | Public deployment and GitHub                                                     | Vercel + Supabase, repository linked above                                                                                                                               |

---

## Edge Cases from Section 5

| Scenario                          | Expected behaviour                               | How TripSplit handles it                                                                                                 |
| :-------------------------------- | :----------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| Person joins mid-trip             | Not charged for earlier expenses unless included | `isEligible()` compares the member's join day to the expense day; admin can force-include (non-admin blocked with `403`) |
| Person leaves early               | Not charged after exit                           | Expense at or after `left_at` excludes the member                                                                        |
| Split among only some people      | Only those are affected                          | Shares are created only for selected, eligible members                                                                   |
| Payer is in the split             | Own share is not owed to self                    | `net = paid − consumed`; the payer's share is consumption, not a debt                                                    |
| Amounts that do not divide evenly | Totals match exactly                             | Largest-remainder rounding; leftover paise rotate by hash of the expense id                                              |
| Circular debts                    | Simplified in settlement                         | Net balances cancel loops; the _Cycle Test_ demo yields 0 transfers                                                      |
| Two people editing at once        | No data loss                                     | Versioned updates (`version`), `409 Conflict`, side-by-side **ConflictToast** diff                                       |
| Stop added between two stops      | Order updates for everyone                       | Fractional `position` midpoint; realtime refetch                                                                         |
| Travel mode changed               | Saved and shown for that journey                 | `mode_to_next` stored on the leg and broadcast                                                                           |

---

## Features

### Core (working on the deployed site)

| Feature                             | Details                                                                                                                                                               | Code                                                                                                                 |
| :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| **Guest and email auth**            | Frictionless guest access via Supabase Anonymous Sign-Ins, or Email/Password                                                                                          | [`app/auth/page.tsx`](./app/auth/page.tsx)                                                                           |
| **Trip wizard and invites**         | Currency search, date pickers, auto-coordinates, 6-char code, share link, QR                                                                                          | [`app/new/page.tsx`](./app/new/page.tsx)                                                                             |
| **Route timeline and map**          | `@dnd-kit` drag-and-drop plus keyboard Move Up/Down (`aria-live`), fractional ordering with auto-rebalance, Nominatim search, Leaflet/OSM map with curved flight arcs | [`route/page.tsx`](./app/trip/%5Bid%5D/route/page.tsx)                                                               |
| **Expense composer**                | Custom numeric keypad, equal and exact splits, planned fixed costs, eligibility badges, admin override, idempotent UUIDs, double-click lock, server re-verification   | [`expense-composer.tsx`](./components/expenses/expense-composer.tsx)                                                 |
| **Balances and why-ledger**         | Diverging bars, animated amounts, _Why this balance?_ (`Paid − Consumed = Net`), _If everyone settled now_ preview                                                    | [`balances/page.tsx`](./app/trip/%5Bid%5D/balances/page.tsx)                                                         |
| **Realtime and optimistic locking** | Presence dots, "is editing" hint, activity feed, reconnect pill, 30 s polling fallback, conflict diff                                                                 | [`use-trip-realtime.ts`](./hooks/use-trip-realtime.ts) · [`versioned-update.ts`](./lib/supabase/versioned-update.ts) |

### Extras (working on the deployed site)

| Feature                            | Details                                                                                                                                                                                                                                                                                         | Code                                                                                                                  |
| :--------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| **Close trip and analysis report** | Pre-close checklist (missing UPI, forced includes, unsettled planned costs), frozen read-only trip, lazy-loaded Recharts with screen-reader data tables, CSV export, print/PDF stylesheet                                                                                                       | [`report/page.tsx`](./app/trip/%5Bid%5D/report/page.tsx)                                                              |
| **Settlement, UPI and Wrapped**    | Greedy vs optimal (bitmask DP) simplification toggle, `upi://pay` deep links and QR, realtime _Mark as paid_ with confetti, SVG settlement graph, swipeable **Trip Wrapped** with image export and WhatsApp summary                                                                             | [`settle/page.tsx`](./app/trip/%5Bid%5D/settle/page.tsx) · [`wrapped/page.tsx`](./app/trip/%5Bid%5D/wrapped/page.tsx) |
| **Trip Movie**                     | Leaflet camera pans/zooms and synchronized animated vignettes across 60–75 s: vehicles moving along legs, flight shadow arcs, offline DiceBear avatars, dining/hotel/ride/ticket/shopping/join/leave/settlement scenes, 1x/2x scrubber, optional music, WebM **Save video** via `MediaRecorder` | [`buildTimeline.ts`](./lib/movie/buildTimeline.ts) · [`TripMovie.tsx`](./components/movie/TripMovie.tsx)              |
| **Feature-flagged AI helpers**     | Gemini stop suggestions with static Indian-city fallbacks, 6 s timeout, rate limit and LRU cache; regex-first natural-language expense pre-fill. **Never calculates money**                                                                                                                     | [`nlp-expense-parser.ts`](./lib/ai/nlp-expense-parser.ts)                                                             |
| **One-click private demo and PWA** | `createDemoTrip()` server action, auto-checking Demo guide, web manifest, service worker with offline read of the last trip, dark mode, screen-reader currency words, OpenGraph image                                                                                                           | [`app/demo/page.tsx`](./app/demo/page.tsx) · [`manifest.ts`](./app/manifest.ts) · [`sw.js`](./public/sw.js)           |

---

## Architecture

```mermaid
flowchart TB
  subgraph Client["Browser / Installable PWA"]
    UI["Next.js App Router pages<br/>Overview · Route · Expenses · Balances · People · Report · Settle · Wrapped · Movie"]
    Engine["Pure /lib/engine<br/>(integer-paise math, greedy and DP debt solver)"]
    RQ["TanStack Query + localStorage offline snapshot"]
    MapCharts["Dynamic chunks (ssr: false)<br/>Leaflet map · Recharts"]
    SW["Service worker (/sw.js)<br/>navigation cache + offline fallback"]
  end

  subgraph Server["Next.js server (Vercel)"]
    SA["Server action: createDemoTrip() (Zod-validated)"]
    ExpAPI["/api/expenses (POST/PATCH/DELETE)<br/>(rate-limited, Zod, re-runs engine.buildShares)"]
    AiAPI["/api/suggest & /api/parse-expense<br/>(feature-flagged, rate-limited, Gemini + fallback)"]
    Health["GET /api/health"]
  end

  subgraph DB["Supabase"]
    Auth["Auth (Email + Anonymous guest)"]
    PG["PostgreSQL + RLS + deferred triggers<br/>(migrations 001-010, transactional RPCs)"]
    RT["Realtime (Postgres Changes + Presence)"]
  end

  UI --> Engine
  UI --> RQ
  UI --> MapCharts
  UI -->|mutation| ExpAPI
  UI -->|AI enabled| AiAPI
  UI -->|demo launch / reset| SA
  ExpAPI --> Engine
  ExpAPI --> PG
  SA --> Auth
  SA -->|seed_demo_trips RPC| PG
  RQ <-->|queries and RPCs| PG
  RQ <-->|live invalidation| RT
  Health --> Auth
```

**Key decisions**

- **Derived, not stored:** balances, analytics and settlements are recomputed from expenses and shares. The only stored snapshot is the settlement written at trip close.
- **Double validation:** the client previews shares with the engine for instant feedback, and the server re-runs the same engine before writing.
- **Graceful degradation:** every external service (Gemini, OSM tiles, Nominatim) has a timeout and a fallback, so the core app works with all of them off.

Full write-up: [`docs/architecture.md`](./docs/architecture.md).

---

## Financial Engine and Domain Logic

All money is stored and computed as **integer minor units (paise, `1 INR = 100 paise`)** with zero floating-point arithmetic. The engine lives in [`/lib/engine`](./lib/engine) with no dependency on React, Next or Supabase.

### Late-joiner and early-leaver eligibility

- Every trip has an IANA timezone (default `Asia/Kolkata`). An expense's `spentAt` maps to a calendar day via `toCalendarDay(spentAt, timeZone)`.
- `isEligible(member, spentAt, timeZone)` is true when `joinedDay <= expenseDay` **and** (`leftAt` is null **or** `spentAt < leftAt`).
- In the Rajasthan demo, **Neha** joined on Day 4, so the Day 2 dinner and Day 3 Ajmer lunch grey her out (`Joined Day 4`).
- Non-admins cannot include ineligible members in **actual** expenses (rejected with HTTP `403` server-side). Admins may force-include them (`forced: true`); this is tagged **Admin override** in expenses, balances and the close-trip checklist.
- **Planned** fixed costs (`kind = "planned"`) skip join/leave restrictions so up-front bookings can be allocated to an explicit list of people.

### Integer-paise rounding

```ts
// splitEqual(totalMinor, memberIds, seed)
base = Math.floor(totalMinor / n);
remainder = totalMinor % n; // always < n
// remainder paise are handed out one each, rotating across sorted member ids
// starting at hashSeed(expense.id) % n (FNV-1a), so one person is not always +1 paisa.
// Invariant: sum(shares) === totalMinor
```

### Debt simplification

- `simplifyDebts(net)`: greedy min-cash-flow with creditor and debtor heaps, deterministic tie-breaking, **at most n − 1 transfers**.
- `simplifyDebtsOptimal(net)` (n ≤ 12): bitmask dynamic programming that splits people into the maximum number of independent zero-sum groups. A group of _k_ people needs _k − 1_ payments, so more groups means fewer payments.
- **Cycle Test:** `Aman → Bhavna → Charan → Aman` (₹1,000 each) nets to zero for everyone, so the plan has **0 transfers** instead of 3.

### Worked example: seeded Rajasthan Trip

The ₹9,000 Jaipur hotel is `kind = 'planned'`, so it appears under **Fixed Costs** and is excluded from the live net settlement below.

| Actual expense                                 | Day | Category   | Paid by |  Total | Shares                                       |
| :--------------------------------------------- | :-: | :--------- | :------ | -----: | :------------------------------------------- |
| Dinner                                         |  2  | food       | Riya    | ₹2,400 | Aman 800 · Riya 800 · Karan 800              |
| Ajmer lunch (uneven 3-way)                     |  3  | food       | Aman    | ₹1,000 | Aman 333.33 · Riya 333.33 · Karan 333.34     |
| Jaipur-Pushkar cab (exact)                     |  3  | transport  | Aman    | ₹3,500 | Aman 1,500 · Riya 1,200 · Karan 800          |
| Scooter (4 incl. Neha)                         |  4  | transport  | Karan   | ₹1,200 | 300 each                                     |
| Lake Pichola boat and fort tickets             |  4  | activities | Neha    | ₹2,800 | 700 each                                     |
| Rajasthani handicrafts (exact)                 |  5  | shopping   | Riya    | ₹2,600 | Aman 600 · Riya 1,100 · Karan 400 · Neha 500 |
| Medical kit, water and tips (after Karan left) |  6  | other      | Neha    |   ₹900 | Aman 300 · Riya 300 · Neha 300               |
| Group photo prints (**Admin override**)        |  6  | other      | Aman    | ₹1,200 | 300 each, Karan forced in                    |

**Total actual spend ₹15,600.00 (`1560000` paise)**

| Member |      Paid |  Consumed |                      Net |
| :----- | --------: | --------: | -----------------------: |
| Neha   | ₹3,700.00 | ₹2,100.00 | **+₹1,600.00** (is owed) |
| Aman   | ₹5,700.00 | ₹4,833.33 |   **+₹866.67** (is owed) |
| Riya   | ₹5,000.00 | ₹5,033.33 |       **−₹33.33** (owes) |
| Karan  | ₹1,200.00 | ₹3,633.34 |    **−₹2,433.34** (owes) |

Invariant: `+160000 + 86667 − 3333 − 243334 = 0`.
Settlement in **3 transfers**: `Karan → Neha ₹1,600.00`, `Karan → Aman ₹833.34`, `Riya → Aman ₹33.33`.

---

## Concurrency and Realtime

| Problem                            | Technique                                                                                                                                                                                                                                  |
| :--------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two edits to the same row          | Integer `version` on `stops` and `expenses`. Writes go through [`updateWithVersion`](./lib/supabase/versioned-update.ts) or the `update_expense_with_shares` RPC (`WHERE version = expected_version`) and return `409 Conflict` when stale |
| Resolving a conflict               | **ConflictToast** reloads the server row and opens [`conflict-diff-dialog.tsx`](./components/trips/conflict-diff-dialog.tsx) comparing _Your edits_ with _Their latest_                                                                    |
| Two people reorder or insert stops | Fractional stop `position` (midpoint); only the moved stop is updated; `rebalanceStopsInDb` re-spaces when gaps get tiny and raises `ConflictError` on concurrent writes                                                                   |
| Seeing others' changes             | Supabase Postgres Changes and Presence on one channel per trip; query invalidation on every event                                                                                                                                          |
| Dropped connection                 | Refetch on focus and reconnect; `Reconnecting...` pill; 30 s polling after 10 s of disconnect                                                                                                                                              |
| Double submit or flaky network     | Client-generated UUID per expense, synchronous submit lock (`isSubmittingRef`), idempotent insert                                                                                                                                          |

Manual test steps: [`docs/concurrency.md`](./docs/concurrency.md).

---

## Security and Privacy

Full security posture and audit notes: [`SECURITY.md`](./SECURITY.md).

- **Row Level Security:** Every table (`users`, `trips`, `members`, `stops`, `expenses`, `expense_shares`, `settlements`, `activity_log`) enforces `is_member(trip_id)` / `is_admin(trip_id)`; admin actions (`close_trip`, `leave_member`, `set_member_role`, `guard_member_update`) are verified in live 2-user isolation tests (`18/18` passing).
- **Zero Service Role Key in App Runtime:** `SUPABASE_SERVICE_ROLE_KEY` is never referenced or bundled. Every server/client request executes under the visitor's own Supabase JWT + RLS.
- **Server Re-Validation & Rate Limiting:** `/api/expenses`, `/api/parse-expense`, `/api/suggest`, and Server Action `createDemoTrip` validate every payload with Zod; write and AI routes enforce sliding-window IP rate limits (`429` + `Retry-After`).
- **HTTP Security Headers & Sanitization:** [`next.config.mjs`](./next.config.mjs) sets `Content-Security-Policy` (with `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`, and `Cross-Origin-Opener-Policy`. [`lib/security/sanitize.ts`](./lib/security/sanitize.ts) escapes map tooltip HTML, strips control characters, hardens JSON-LD, and validates `upi:`/`https:` links.
- **Supply Chain:** Dependencies in [`package.json`](./package.json) are pinned to exact versions, [`@dicebear/collection`](./package.json) is upgraded (`9.4.3`), and weekly npm/GitHub Actions PRs are automated via [`.github/dependabot.yml`](./.github/dependabot.yml).

---

## Accessibility and Performance

TripSplit targets **WCAG 2.2 Level AA** across light and dark themes:

- **Landmarks & Navigation:** Every route provides a keyboard-focusable **"Skip to main content"** link (`#main-content`), semantic `<header>`, `<nav>`, `<main>`, and `<footer>` landmarks, a single `<h1>` per page, and logical heading order.
- **Keyboard & Focus Management:** Interactive elements maintain visible `:focus-visible` outlines, sheets/dialogs/drawers trap and restore focus (Radix UI / Vaul), and route stop reordering supports keyboard (`@dnd-kit` `KeyboardSensor` + Move Up/Down buttons) with live **`aria-live="polite"`** announcements (`Moved <stop> from position X to position Y`).
- **Forms, Icons & Charts:** Validation errors bind via `aria-invalid`, `aria-describedby`, and `role="alert"`; icon-only buttons carry `aria-label`; statuses never rely on colour alone; every Recharts chart and `SettlementGraph` provides a screen-reader `<table>` text alternative.
- **Spoken Currency, Contrast & Zoom:** `Money` and `AnimatedMoney` announce full Indian-English words (`paiseToSpokenWords`), light/dark palettes meet `>= 4.5:1` text and `>= 3:1` UI contrast, touch targets stay `>= 44px`, `overflow-x: clip` prevents horizontal scroll at 200% zoom, and `MotionConfig reducedMotion="user"` honours `prefers-reduced-motion`.
- **Performance:** Maps and Recharts are code-split (`next/dynamic`, `ssr: false`); PWA service worker provides offline reads for the last opened trip.

---

## Tech Stack

| Layer                         | Choice                                                                                                                                                                       |
| :---------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework                     | Next.js 14 (App Router, Server Actions, Route Handlers), strict TypeScript (`noUncheckedIndexedAccess`, `noImplicitReturns`)                                                 |
| UI                            | Tailwind CSS v3, Radix UI primitives, `vaul` bottom drawer, `framer-motion`, Lucide icons                                                                                    |
| State and realtime            | TanStack Query, Supabase SSR, Supabase Realtime (Postgres Changes + Presence)                                                                                                |
| Database                      | Supabase PostgreSQL with RLS, deferrable share-sum triggers and PL/pgSQL transactional RPCs                                                                                  |
| Maps and charts               | Leaflet + OpenStreetMap + Nominatim, Recharts (code-split)                                                                                                                   |
| Validation, quality and tests | Zod, Vitest, React Testing Library, `fast-check`, Playwright + `@axe-core/playwright`, ESLint (`--max-warnings=0`), Prettier, Knip, Husky + `lint-staged`, GitHub Actions CI |
| Hosting                       | Vercel (app) and Supabase (database, auth, realtime)                                                                                                                         |

---

## Setup, Environment and Deployment

### Local setup

```bash
git clone https://github.com/rajprashant3302/TripSplit.git tripsplit
cd tripsplit
npm ci
cp .env.example .env.local
# fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

npm run dev        # http://localhost:3000, then click "Try the live demo"
```

Optional CLI helpers once migrations `001`-`010` are applied:

```bash
npm run demo:seed    # private Rajasthan Trip + Cycle Test for an anonymous Aman user
npm run demo:reset   # reset that user's demo trips to the Day 1-6 baseline
```

### Environment variables

| Variable                               | Required    | Exposure                | Purpose                                                                           |
| :------------------------------------- | :---------- | :---------------------- | :-------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes         | Public                  | Supabase project URL                                                              |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes\*       | Public                  | Supabase publishable key                                                          |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`        | Fallback\*  | Public                  | Legacy alias if the publishable key is omitted                                    |
| `NEXT_PUBLIC_APP_URL`                  | Recommended | Public                  | Canonical URL for OpenGraph and share links (default `http://localhost:3000`)     |
| `NEXT_PUBLIC_ENABLE_AI`                | Optional    | Public                  | `"true"` shows _Ideas for this stop_ and natural-language quick add (default off) |
| `ENABLE_AI`                            | Optional    | Server only             | Server-side switch for `/api/suggest` and `/api/parse-expense`                    |
| `GEMINI_API_KEY`                       | Optional    | **Secret, server only** | Gemini key; without it, curated static fallbacks and regex parsing are used       |
| `GEMINI_MODEL`                         | Optional    | Server only             | Overrides the model (default `gemini-2.0-flash`)                                  |

\* Set at least one of the two Supabase key variables.

### Deploy in 5 minutes

1. **Supabase:** create a project; under **Authentication → Providers** enable **Email** and **Anonymous Sign-Ins** (needed for guest rooms and the one-click demo).
2. **Migrations:** in **SQL Editor** run [`supabase/migrations/`](./supabase/migrations) in order:

   |  #  | File                                         | Purpose                                                |
   | :-: | :------------------------------------------- | :----------------------------------------------------- |
   | 001 | `001_init.sql`                               | Schema, RLS, triggers, Realtime publication, base RPCs |
   | 002 | `002_trip_preview_and_admin_rpcs.sql`        | Trip preview and admin RPCs                            |
   | 003 | `003_grants_for_authenticated.sql`           | Grants                                                 |
   | 004 | `004_fix_generate_join_code.sql`             | Join-code fix                                          |
   | 005 | `005_fix_users_empty_email.sql`              | Anonymous users fix                                    |
   | 006 | `006_expense_transaction_rpcs.sql`           | Transactional expense RPCs                             |
   | 007 | `007_settlements_realtime_and_mark_paid.sql` | Settlements realtime and mark-as-paid                  |
   | 008 | `008_sync_upi_to_members.sql`                | UPI ID sync                                            |
   | 009 | `009_demo_trips_rpc.sql`                     | Demo seeding RPC                                       |
   | 010 | `010_demo_all_possibilities.sql`             | Complete Day 1–6 multi-category seeded trip            |

3. **Vercel:** import the repo (Next.js preset, root `./`) and set the environment variables above.
4. **Verify:** open `/api/health`; it should return `{ "ok": true, "status": "healthy" }`.

---

## Testing

```bash
npm run format:check  # Prettier formatting check
npm run lint          # next lint --max-warnings=0 (enforced in CI & pre-commit)
npm run typecheck     # tsc --noEmit (strict + noUncheckedIndexedAccess)
npm run test:coverage # vitest run --coverage (27 test files, 151 tests)
npm run test:e2e      # Playwright Rajasthan E2E + @axe-core/playwright WCAG 2.2 AA scan (runs in CI)
```

Measured Vitest v8 coverage summary:

- **`/lib/engine`:** **98.63% Statements · 88.80% Branches · 100% Functions · 99.43% Lines**
- **Overall (`lib/`, `hooks/`, `app/api/`, tested `components/`):** **79.77% Statements · 64.09% Branches · 77.92% Functions · 82.60% Lines**

| Area                                         | What is covered                                                                                                                                                                                   |
| :------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/lib/engine` (59 tests)                     | Eligibility monotonicity, uneven rounding, exact-split validation, balances, greedy & optimal settlement, `fast-check` invariants                                                                 |
| API & Security (`app/api/`, `lib/security/`) | `403` on non-admin force-includes & closed-trip writes, `409` conflicts, `429` rate limiting, `400` malformed JSON, CSP/header assertions, HTML/URI/JSON-LD sanitization                          |
| UI Components (`components/`)                | `ExpenseComposer` (late-joiner lock, live Remaining counter & Save lock, double-click lock), `RouteTimeline` (midpoint insert, travel modes, keyboard moves, Nominatim debounce), `ui-kit`        |
| Route, Movie, AI & Queries                   | `buildTimeline`, `projection`, fractional positions/rebalance + DB error checks, NLP parser, selectors, reports, realtime hooks, OCC version conflicts, demo guide                                |
| Playwright E2E & Axe ([`e2e/`](./e2e))       | Rajasthan full workflow (`e2e/rajasthan.spec.ts`) & light/dark/200%-zoom `@axe-core/playwright` audit (`e2e/a11y.spec.ts`), automated in [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) |

Manual QA scenarios and results: [`docs/QA.md`](./docs/QA.md).

---

## Project Structure

```text
tripsplit/
├── app/                    # App Router pages, route handlers, manifest, OG image
│   ├── trip/[id]/          # overview, route, expenses, balances, people, report, settle, wrapped, movie
│   └── auth/  new/  join/[code]/  demo/  changelog/  design/  api/
├── components/             # ui, ui-kit, expenses, route, trips, report, settle, movie, landing
├── hooks/                  # useTripRealtime, useTripBalances, useMoviePlayback, useOnlineStatus, useIsDesktop
├── lib/
│   ├── engine/             # pure money logic (no framework imports)
│   ├── security/           # sliding-window rate limiter & HTML/URI/JSON-LD sanitizers
│   ├── movie/              # timeline builder, geo outlines, and map projection
│   ├── ai/                 # NLP expense parser, stop suggestions
│   ├── route/              # fractional ordering, distance & map geometry helpers
│   ├── queries/            # TanStack Query keys, hooks, selectors, CSV/report helpers
│   ├── supabase/           # clients, versioned updates, auth helpers
│   └── constants / date / demo / money / expenses
├── types/                  # shared domain types & ambient declarations
├── e2e/                    # Playwright Rajasthan E2E & @axe-core/playwright WCAG 2.2 AA specs
├── supabase/migrations/    # 001-010 SQL migrations
├── docs/                   # architecture, QA, concurrency, demo script
├── SECURITY.md             # Security policy, npm audit notes, headers & RLS guarantees
└── public/                 # sw.js, audio, images, icons
```

---

## Declared Libraries and Assets

All third-party packages are open source and declared in [`package.json`](./package.json) (pinned exact versions): `next`, `react`, `@supabase/supabase-js`, `@supabase/ssr`, `@tanstack/react-query`, `tailwindcss`, `tailwindcss-animate`, `class-variance-authority`, `clsx`, `tailwind-merge`, Radix UI primitives, `vaul`, `framer-motion`, `@dicebear/core` + `@dicebear/collection`, `@dnd-kit/core`, `@dnd-kit/sortable`, `leaflet` (OpenStreetMap tiles and Nominatim), `recharts`, `qrcode.react`, `html-to-image`, `canvas-confetti`, `date-fns`, `lucide-react`, `sonner`, `zod`, `vitest`, `@testing-library/react`, `fast-check`, `@playwright/test`, `@axe-core/playwright`, `husky`, `lint-staged`, `jscpd`, `knip`.

No pre-built app templates or commercial boilerplates were used.

**Media:** [`public/audio/trip-theme.wav`](./public/audio/trip-theme.wav) is an original 4-second C-major pentatonic ambient loop generated procedurally with Node PCM synthesis (CC0 / royalty-free), used as optional Trip Movie music.

---

## Known Limitations and Roadmap

**Limitations**

- **External services:** map tiles (OpenStreetMap) and place search (Nominatim) are third-party. If they fail, the route timeline keeps working and the map shows a friendly _Map unavailable_ state.
- **Schema bootstrap:** migrations `001`-`010` and Anonymous Auth must be set up once on a new Supabase project.
- **UPI links:** `upi://pay` opens installed UPI apps on mobile; on desktop, use the QR modal or copy the amount and VPA.
- **Offline scope:** offline mode is read-only for the last opened trip; creating or editing expenses needs a connection.

**Roadmap**

- Google sign-in and persistent profiles
- Multi-currency expenses with cached exchange rates
- Receipt photo attachments
- Per-stop and per-category budgets with over-budget alerts

---

## Credits

Built during the **GDG IIT Patna × Hack2Skill** hackathon (7-8 Dec) by [@rajprashant3302](https://github.com/rajprashant3302), with Next.js 14, Supabase, Leaflet/OpenStreetMap, Recharts and deterministic integer-paise algorithms.

Source: https://github.com/rajprashant3302/TripSplit · Live: https://trip-split-gold.vercel.app/
