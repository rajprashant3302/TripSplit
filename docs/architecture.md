# TripSplit Architecture Guide

## 1. High-Level Layers

TripSplit separates **UI & Realtime State**, **Pure Financial Engine**, **Validated Route Handlers / Server Actions**, and **PostgreSQL Security / RPCs**:

```
app/** & components/**   -->   lib/engine/** (zero framework deps, integer paise)
         |                              ^
         v                              |
   lib/queries/**                app/api/expenses/route.ts
(TanStack Query + Realtime)      (re-validates & inserts via RPC)
         |                              |
         +-------------> Supabase Postgres + RLS + PL/pgSQL RPCs (001–009)
```

---

## 2. Directory Responsibilities

- `/lib/engine/` — Pure TypeScript money math (`splitEqual`, `validateExact`, `buildShares`, `isEligible`, `computeBalances`, `simplifyDebts`, `simplifyDebtsOptimal`, `computeSettlementStats`). Never touches floats, React, or Supabase.
- `/lib/queries/` — TanStack Query hooks (`trips.ts`, `stops.ts`, `expenses.ts`, `use-trip-realtime.ts`, `selectors.ts`, `report.ts`) managing optimistic UI, versioned mutations, memoised balance/ledger derivations, and offline `localStorage` snapshots for the last opened trip.
- `/lib/ai/` & `/app/api/{suggest,parse-expense}/` — Strictly optional, feature-flagged (`NEXT_PUBLIC_ENABLE_AI`) stop suggestions and NLP pre-fill. Never persists money without user confirmation and `/lib/engine` verification.
- `/app/demo/` & `/lib/demo/` — One-click `createDemoTrip()` Server Action calling `seed_demo_trips` RPC, plus `evaluateDemoGuideSteps()` powering the 5-step auto-checking floating Demo guide.
- `/supabase/migrations/` — Ordered SQL migrations (`001`–`009`) defining schema, RLS (`is_member`, `is_admin`), deferrable `DEFERRABLE INITIALLY DEFERRED` share-sum constraints, closed-trip write locks (`prevent_closed_trip_writes`), Realtime publication, UPI sync triggers, and isolated per-visitor demo seeding.

---

## 3. Data Integrity & Transactional Invariants

1. **Deferred Share-Sum Constraint (`assert_expense_shares_sum`):** Ensures every active row in `expenses` satisfies `SUM(expense_shares.share_minor) = expenses.amount_minor` upon transaction commit.
2. **Double Engine Validation (`POST /api/expenses`):** Client previews shares with `engine.buildShares`; server re-fetches trip timezone and member roster from Supabase, re-runs `engine.buildShares`, rejects any mismatch (`400`), and calls `create_expense_with_shares` or `update_expense_with_shares` atomically inside one PostgreSQL transaction.
3. **Optimistic Concurrency Control (`version`):** `stops` and `expenses` increment `version` on every update (`WHERE version = expected_version`). Zero affected rows raises `409 Conflict` / `ConflictError`, triggering `ConflictToast` and reloading the latest row for side-by-side comparison.
4. **Closed-Trip Immutability:** `close_trip()` snapshots computed settlement rows and flips `trips.status = 'closed'`. Triggers block subsequent mutations on stops, expenses, shares, and members while allowing `mark_settlement_paid()` (gated via `app.allow_settlement_mark`) and demo resets (`app.allow_demo_reset`).
5. **Realtime + Resilience:** `useTripRealtime` listens to `postgres_changes` across 6 tables and Presence per tab/member. If WebSocket drops for 10s, the UI displays `Reconnecting...` and polls every 30s, refetching immediately on window focus or `online` restoration.
