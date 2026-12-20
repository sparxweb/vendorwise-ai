# VENDORWISE — Phase 6 Demo-First Completion Report

**Repository:** `https://github.com/sparxweb/vendorwise-ai`  
**Branch:** `main`  
**Date:** `2026-12-20`

---

## 1. Root Cause Fixed

When `.env.local` contained Supabase credentials, `requireAuthContext()` previously rejected any unauthenticated browser visit with `401 UNAUTHORIZED`, blocking `/dashboard`, `/invoices`, `/purchase-orders`, `/vendors`, `/exceptions`, `/memory`, `/assistant`, and `/settings` behind a `"Sign in Required"` wall.

---

## 2. Demo-First Architecture Implemented

- **Explicit mode toggle** (`src/config/app.ts`, `.env.example`): Added `isDemoModeEnabled()` controlled by `NEXT_PUBLIC_ENABLE_DEMO_MODE` (defaults to `true` for public demo workspaces; set to `false` with Supabase configured to strictly require Supabase Auth).
- **Safe dual-mode context** (`src/lib/auth/context.ts`):
  - If a real Supabase user session exists, uses their authenticated profile & organization with full RLS.
  - Otherwise, when Demo-First mode is enabled, serves the isolated synthetic workspace (**Starkven Demonstration Finance**, **Demo Finance Admin**, **Finance Administrator**). Never bypasses RLS on real customer records.
- **Populated synthetic seed** (`src/lib/supabase/demo-store.ts`):
  - **Alpha Components**: `PO-1021` (100 × ₹120 = ₹12,000 + 18% GST = ₹14,160), `INV-2041` (resolved as `vendor_clarification_requested`), and `INV-2042` (open `unit_price_mismatch` of ₹5/unit, ₹500 pre-tax / ₹590 GST-inclusive variance).
  - **Beta Industrial Logistics**: `PO-2040` and clean matched `INV-3001` (isolated separate vendor).
- **Visible `DEMO ENVIRONMENT` badge & clean identity** (`src/components/layout/app-shell.tsx`, `src/app/api/v1/profile/route.ts`): Displays **Demo Finance Admin · Finance Administrator** and **Starkven Demonstration Finance** immediately with zero login walls and zero `"Priya Nair"` placeholders.
- **Confirmed Reset Demo Data** (`src/app/(dashboard)/settings/page.tsx`): Adds inline confirmation calling `POST /api/v1/demo/reset` (strictly forbidden `403` when connected to a real Supabase database).

---

## 3. Live Smoke Test Results (`next start -p 3098`, `.env.local` loaded)

```text
PROFILE: Demo Finance Admin | Finance Administrator | Starkven Demonstration Finance | mode=demo
DASHBOARD: invoices=3 pending=1 resolved=1 vendors_review=1 mode=demo
PAGE /dashboard -> 200
PAGE /invoices -> 200
PAGE /purchase-orders -> 200
PAGE /vendors -> 200
PAGE /exceptions -> 200
PAGE /memory -> 200
PAGE /assistant -> 200
PAGE /settings -> 200
EXCEPTIONS_COUNT: 2
RESET: True
```

---

## 4. Quality Check Results

| Check | Result |
| --- | --- |
| `npm run typecheck` | **Passed** |
| `npm run lint` | **Passed** |
| `npm run build` | **Passed** (Next.js 15.5.31, **28/28 routes**) |
| `npm test` | Blocked locally by Windows Application Control on `rollup.win32-x64-msvc.node`; runs automatically in GitHub Actions Linux CI (`.github/workflows/ci.yml`). |

---

## 5. Remaining Notes

- Hindsight Cloud (`api.hindsight.ai`) and Groq (`openai/gpt-oss-120b`) remain real live integrations when `.env.local` is configured.
- Demo mode uses an isolated in-memory synthetic store on the server rather than writing anonymous changes into a real Supabase database; set `NEXT_PUBLIC_ENABLE_DEMO_MODE=false` after applying `0001_initial_schema.sql` and `0002_reliability_outbox.sql` to run strictly in authenticated Connected Database mode.
