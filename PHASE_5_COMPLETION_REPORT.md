# VENDORWISE — Phase 5 Completion Report

**Repository:** `https://github.com/sparxweb/vendorwise-ai`  
**Branch:** `main`  
**Date:** `2026-12-20`

---

## 1. Root Cause of Dashboard Failure

When `.env.local` has Supabase credentials configured, `requireAuthContext()` switches from `demo` mode to `supabase` mode. Two conditions triggered a failure response from `/api/v1/dashboard`:

1. **Unauthenticated session (`401 UNAUTHORIZED`)** when no Supabase Auth session is active.
2. **Missing database tables (`public.organizations` ... `public.audit_logs` not in schema cache)** because `supabase/migrations/0001_initial_schema.sql` and `0002_reliability_outbox.sql` have not yet been executed in the Supabase SQL Editor.

Previously, `src/app/(dashboard)/dashboard/page.tsx` caught every non-200 response and displayed a blind generic `"Failed to load dashboard metrics"` error.

### Fix Applied
- Updated `src/app/api/v1/dashboard/route.ts` to map missing-table/schema-cache errors explicitly to `503 DB_SCHEMA_MISSING` with safe, structured logging via `logServerEvent`.
- Updated `src/app/(dashboard)/dashboard/page.tsx` to render dedicated, actionable states:
  - `401 UNAUTHORIZED` → **Sign In Required** card with link to `/login` and `/settings`.
  - `503 DB_SCHEMA_MISSING` / `PROFILE_NOT_FOUND` → **Database Setup Required** card listing the exact ordered SQL files and a **Retry Dashboard** button.
  - Other errors → Exact error code, sanitized message, and **Retry** button.

---

## 2. User Identity Correction (Removed Hardcoded "Priya Nair")

Removed all hardcoded `"Priya Nair"` references from:
- `src/components/layout/app-shell.tsx` — now dynamically loads the real authenticated profile and organization name from `GET /api/v1/profile` (or honestly displays `"Not signed in"` when `401`).
- `src/lib/supabase/demo-store.ts` — replaced with `"Demo Finance Admin"` (`demo@starkven-demo.example`).
- `src/app/(auth)/register/page.tsx` — replaced placeholder with `"Your full name"`.

Added **`src/app/api/v1/profile/route.ts`**:
- `GET` returns the authenticated user's profile, initials, role label, and workspace name.
- `PATCH` allows updating **only** `full_name` (validated with Zod); users cannot modify `role` or `organization_id`.

---

## 3. Live Service & Migration Status

| Service | Status | Notes |
| --- | --- | --- |
| **Hindsight Cloud (`api.hindsight.ai`)** | **VERIFIED LIVE** | `bank=vendorwise-org-starkven-demo` connected (`getBankProfile` OK). Prior live E2E verified `retain`, fresh Alpha `recall` (`count=2`), and Beta isolation (`count=0`, `raw=2`). |
| **Groq (`openai/gpt-oss-120b`)** | **VERIFIED LIVE** | Live JSON response confirmed: `{"ok":true,"human_approval_required":true}`. |
| **Supabase PostgreSQL** | **Migrations Still Pending** | Connection succeeds; all 11 tables (`organizations`, `profiles`, `vendors`, `purchase_orders`, `purchase_order_items`, `invoices`, `invoice_items`, `invoice_exceptions`, `exception_resolutions`, `vendor_memory_events`, `audit_logs`) are still missing from the schema cache. |

---

## 4. Quality Check Results

| Check | Result |
| --- | --- |
| `npm run typecheck` | **Passed** |
| `npm run lint` | **Passed** |
| `npm run build` | **Passed** (Next.js 15.5.31, **28/28 routes**, including `/api/v1/profile`) |
| `npm test` | Blocked locally by Windows Application Control on `rollup.win32-x64-msvc.node`; runs automatically on `ubuntu-latest` in `.github/workflows/ci.yml`. |

---

## 5. Exact Remaining Action for You

Execute these SQL files in order inside your **Supabase Dashboard → SQL Editor**:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_reliability_outbox.sql`
3. *(Optional synthetic demo data)* `supabase/seed.sql`

Then run `npm run dev`, sign in (or click **Settings → Run Live Connectivity Probe**), and reload `/dashboard`.
