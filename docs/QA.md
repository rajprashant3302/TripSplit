# TripSplit Quality Assurance Matrix

## 1. Automated Verification Commands

| Check                                          | Command                | Expected Result                              |
| :--------------------------------------------- | :--------------------- | :------------------------------------------- |
| TypeScript strict + `noUncheckedIndexedAccess` | `npm run typecheck`    | Exit code `0`, 0 errors                      |
| ESLint & Next.js rules                         | `npm run lint`         | Exit code `0`, 0 warnings/errors             |
| Formatting                                     | `npm run format:check` | All files match Prettier rules               |
| Unit & property tests                          | `npm test`             | 11 test files, 92 tests pass                 |
| Production build                               | `npm run build`        | Compiles all static & dynamic routes cleanly |

---

## 2. End-to-End Manual QA Checklist

### A. Auth & Onboarding

- [ ] Home (`/`) loads on `390px` mobile and desktop with zero horizontal overflow.
- [ ] `/auth`: Sign up / Sign in with email and Guest (`Continue as Guest` anon auth) work without `users_email_key` collisions.
- [ ] `/new`: 3-step trip wizard creates trip, auto-populates destination coordinates, and shows shareable 6-char code + QR.
- [ ] `/join/[code]`: Invalid code shows `ErrorState`; valid code previews members and joins into `/trip/[id]`.

### B. Route & Leaflet Map (`/trip/[id]/route`)

- [ ] Stops render in ascending `position` with dynamic OpenStreetMap Leaflet map (`ssr: false`).
- [ ] Adding a mid-route stop (`Ajmer` between `Jaipur` & `Pushkar`) places it using midpoint fractional position.
- [ ] Dragging a stop or clicking Move Earlier/Later (`ArrowUp`/`ArrowDown` accessible buttons) updates order and map polylines live.
- [ ] Switching travel mode (`car`, `bus`, `train`, `flight`, `bike`, `walk`) updates polyline style (curved dashed arc for `flight`, dashed for `walk`).
- [ ] Blocking tile requests triggers `"Map unavailable"` fallback while timeline edits keep working.

### C. Expenses, Eligibility & Optimistic Locking (`/trip/[id]/expenses`)

- [ ] `+` opens bottom drawer on mobile (`390px`), centered dialog on desktop (`md+`).
- [ ] Equal split `₹1,000` among 3 shows `333.33` / `333.33` / `333.34` and live caption `1 paisa extra to ...`.
- [ ] Exact split keeps Save disabled until `"Remaining ₹X"` equals `₹0`.
- [ ] Day 2 expense grays out **Neha (`Joined Day 4`)**; Admin can force-include (`Admin override` badge), non-admin cannot.
- [ ] `"Planned / fixed cost"` appears in top Fixed Costs card and does not alter live net balances.
- [ ] Simultaneous edit on two browsers raises `ConflictToast` (`Review changes` side-by-side diff). See [docs/concurrency.md](file:///home/rajpr/tripsplit/docs/concurrency.md).

### D. Balances, Report, Settle & Wrapped

- [ ] `/trip/[id]/balances`: Diverging green/red bars sum to `₹0` net; tapping a member opens `"Why this balance?"` ledger drawer.
- [ ] `/trip/[id]/report`: KPI cards, per-person sparklines, dynamic Recharts (category donut, daily area, paid vs consumed) + accessible tables, CSV download, and print stylesheet all render in both light and dark modes.
- [ ] **Close trip** shows pre-close checklist, freezes edits across tabs, snapshots `settlements`, and renders `/trip/[id]/settle` (`Pay via UPI`, QR modal, `Mark as paid` confetti, Greedy vs Optimal toggle, SVG settlement graph).
- [ ] `/trip/[id]/wrapped`: Swipeable Framer Motion cards, PNG Share/Download export, and WhatsApp text copy.

### E. AI, Demo, PWA & Polish

- [ ] With `NEXT_PUBLIC_ENABLE_AI` unset/false: neither stop suggestions nor NLP quick-add renders.
- [ ] With `NEXT_PUBLIC_ENABLE_AI=true`: `"Ideas for this stop"` expands with `"AI suggestion"` badge + `"+ Add to notes"`, and NLP `"Dinner 2400 paid by Riya split among all"` pre-fills the composer.
- [ ] `/demo`: Provisions isolated copy as Aman + `Cycle Test` (`0` transfers), auto-checks all 5 Demo guide steps, and `"Reset demo"` restores clean Day 1–6 state.
- [ ] `/api/health`: Returns HTTP `200` when Supabase is reachable.
- [ ] Dark mode toggle, keyboard tab focus rings, screen-reader `aria-label` spoken amounts on `Money`, `/404`, and offline last-trip read work cleanly.
