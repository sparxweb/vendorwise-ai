# VENDORWISE System Architecture

## Overview

VENDORWISE (**AI Vendor Exception & Payment Intelligence Agent**) is a single full-stack Next.js (App Router) financial operations application that pairs a **deterministic accounts-payable matching engine** with **persistent vendor exception memory** powered by Hindsight (`@vectorize-io/hindsight-client`) and schema-constrained reasoning via Groq.

## Architectural Principles

1. **Single full-stack Next.js application**: No separate Python microservice. UI pages and REST API route handlers (`src/app/api/v1/*`) share TypeScript domain types, Zod validation schemas, and server-only services.
2. **Deterministic financial authority**: All monetary arithmetic uses `decimal.js` with explicit currency-aware rounding (`src/lib/financial/money.ts`). The LLM never computes, modifies, or overrides authoritative totals.
3. **Human-in-the-loop financial control**: The AI agent can never authorize, execute, or release payments, nor close an exception independently. Only an authenticated human employee can record a resolution.
4. **Server-side secret isolation**: `SUPABASE_SERVICE_ROLE_KEY`, `HINDSIGHT_API_KEY`, and `GROQ_API_KEY` are strictly server-only and never serialized to the client.
5. **Organization-scoped isolation**: Every database table uses Supabase Row Level Security (RLS), and every Hindsight memory bank ID is resolved server-side from the authenticated user's organization profile—never from an untrusted request parameter.
6. **Honest degradation**: When Hindsight or Groq credentials are absent or unreachable, deterministic invoice matching continues to work and the UI reports the exact operational status (`unconfigured`, `authentication_failed`, `bank_unavailable`, etc.) without fabricating memory results.

## System Flow

```text
PDF Upload (untrusted input)
   │
   ▼
Server Extraction Service (pdf-parse + OCR-required detection)
   │
   ▼
Human Extraction Review & Correction
   │
   ▼
Deterministic Matching Engine (decimal.js vs Purchase Order)
   │
   ├── No mismatches → status: matched
   └── Mismatches    → invoice_exceptions (open)
                           │
                           ▼
             Vendor Intelligence Agent
               1. Gather current invoice + PO evidence
               2. Recall relevant Hindsight memories (org bank)
               3. Construct prompt-injection-hardened context
               4. Call Groq with Zod-validated JSON output
               5. Return structured recommendation (human approval required)
                           │
                           ▼
             Human Exception Resolution (Exception Center)
               1. Employee records decision + explanation
               2. Write exception_resolutions + audit_logs
               3. Retain concise operational memory in Hindsight (idempotent)
               4. Record vendor_memory_events ledger row
```

## Module Layout

- `src/lib/financial/` — Decimal-safe money utilities, currency rounding, and formatting.
- `src/lib/validations/` — Zod schemas for invoices, POs, vendors, exceptions, resolutions, and agent outputs.
- `src/lib/security/` — Safe PDF upload validation, prompt-injection sanitization, and server error mapping.
- `src/lib/supabase/` — Browser, server, and admin Supabase clients plus demo-mode fallback repository.
- `src/services/` — Business services (`matching.service.ts`, `extraction.service.ts`, `hindsight.service.ts`, `groq.service.ts`, `agent.service.ts`, `exception.service.ts`, `invoice.service.ts`, `audit.service.ts`).
- `src/app/api/v1/` — Versioned REST route handlers.
- `src/app/(dashboard)/` — Enterprise light-theme financial operations interface.
