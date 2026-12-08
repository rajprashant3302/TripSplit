# Security Policy & Hardening Summary

## 1. Dependency Supply Chain (`npm audit`, Pinning, Dependabot)

- All direct `dependencies` and `devDependencies` in [`package.json`](package.json) are **pinned to exact versions** (no `^` or `~` ranges) synchronized with `package-lock.json`.
- Automated weekly security & dependency update PRs are enabled via [`.github/dependabot.yml`](.github/dependabot.yml) for both `npm` and `github-actions`.
- Non-breaking `npm audit fix` resolved the `@dicebear/initials` / `@dicebear/collection` (`GHSA-gcr2-9v8m-gq45`) SVG injection advisory (`@dicebear/collection` pinned at `9.4.3`).
- Remaining upstream advisories under `next@14.2.35` / `eslint@8.57.1` / `eslint-config-next@14.2.35` (`postcss`, `glob`, `minimatch` transitive chains) require breaking major upgrades to Next `16.x` and ESLint `10.x`. Mitigations in place:
  - No `images.remotePatterns` or `next/image` optimization proxies are exposed; external images use `unoptimized` or client Canvas/Leaflet tile rendering.
  - No wildcard URL `rewrites()` exist in [`next.config.mjs`](next.config.mjs).
  - The only Server Action (`createDemoTrip` in `app/demo/actions.ts`) validates its sole boolean option with Zod and forwards the caller's own Supabase JWT.
  - Security-sensitive ESLint & `glob` devDependencies execute only during local builds/CI, never on untrusted runtime input.

## 2. HTTP Security Headers

Configured globally in [`next.config.mjs`](next.config.mjs) (`poweredByHeader: false` and `headers()` across `/(.*)`):

- `Content-Security-Policy` with explicit origins (`'self'`, `*.supabase.co`, `wss://*.supabase.co`, `*.tile.openstreetmap.org`, `nominatim.openstreetmap.org`, `fonts.googleapis.com` / `fonts.gstatic.com`), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and **`frame-ancestors 'none'`**
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self), interest-cohort=()`
- `X-Frame-Options: DENY`
- `X-DNS-Prefetch-Control: off`
- `Cross-Origin-Opener-Policy: same-origin`

## 3. Row-Level Security (RLS) & Server Authorization

- **Zero Service Role Key in App Runtime:** `SUPABASE_SERVICE_ROLE_KEY` is never referenced or loaded in client bundles, Server Components, middleware, or API routes. Every Supabase client (`lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/middleware.ts`) uses the public key plus the signed-in visitor's session JWT.
- **Database Isolation:** All tables (`users`, `trips`, `members`, `stops`, `expenses`, `expense_shares`, `settlements`, `activity_log`) enforce Postgres RLS via `public.is_member(trip_id)` and `public.is_admin(trip_id)`. Triggers lock closed trips (`prevent_closed_trip_writes`) and block non-admin role/exit edits (`guard_member_update`).
- **API Route Enforcement (`app/api/expenses/route.ts`):** Recomputes deterministic split shares on the server with `buildShares(..., actorIsAdmin)`, rejecting non-admin force-includes, closed-trip mutations, and RLS failures with HTTP **`403`** and share tampering with HTTP **`400`**.

## 4. API Validation, Rate Limiting & Output Sanitization

- **Zod Validation:** Every API route (`app/api/expenses/route.ts`, `app/api/parse-expense/route.ts`, `app/api/suggest/route.ts`) and Server Action (`app/demo/actions.ts`) validates inputs strictly with Zod and returns HTTP `400` on malformed JSON.
- **Burst Rate Limiting (`lib/security/rate-limit.ts`):** Sliding-window IP rate limiters protect write (`POST`/`PATCH`/`DELETE /api/expenses`, 60 req/min) and AI endpoints (`/api/parse-expense`, 20 req/min; `/api/suggest`, 15 req/min), returning HTTP **`429`** with `Retry-After`.
- **HTML / URI / JSON-LD Sanitization (`lib/security/sanitize.ts`):** Escapes user-supplied stop names rendered into Leaflet HTML tooltips (`escapeHtml`), strips unsafe control characters (`sanitizeText`), escapes `<`/`>`/`&` inside inline JSON-LD (`serializeSafeJsonLd`), and enforces explicit protocol allowlists (`upi:`, `https:`) on payment and share links (`safeExternalHref`).

## 5. Secrets & Environment Hygiene

- Tracked files and git commit history were scanned with no leaked keys, JWTs, or private credentials.
- [`.env.example`](.env.example) documents all supported public and server-only environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ENABLE_AI`, `ENABLE_AI`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `NEXT_DIST_DIR`).
