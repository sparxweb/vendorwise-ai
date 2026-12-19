# VENDORWISE

**AI Vendor Exception & Payment Intelligence Agent**  
*Remember Every Vendor. Resolve Every Exception.*

VENDORWISE is a full-stack accounts-payable financial operations application built with **Next.js App Router**, **Supabase PostgreSQL + RLS**, **Groq LLM**, and **persistent agent memory via Hindsight (`@vectorize-io/hindsight-client`)**.

> **Human Control Guarantee**: VENDORWISE never authorizes, executes, or releases payments, and never closes financial exceptions autonomously. All decisions remain under explicit human control.

## Key Features

- **Enterprise AP Dashboard** — Live KPI metrics computed from accessible records (processed invoices, pending exceptions, resolved exceptions, duplicate candidates, vendors under review).
- **PDF Invoice Extraction** — Server-side selectable-text PDF extraction (`pdf-parse`) with strict MIME/magic-byte validation, explicit `ocr_required` detection for scanned PDFs, and a human review/correction form.
- **Deterministic Financial Matching Engine** — Decimal-safe (`decimal.js`) PO matching independent of the LLM: unit-price mismatches, quantity mismatches, unexpected line items, missing POs, duplicate invoices, currency/tax/total mismatches, and payment-term differences.
- **Persistent Hindsight Vendor Memory** — Server-only integration with `@vectorize-io/hindsight-client` (`createBank`, `retain`, `recall`, `reflect`), isolated per organization, idempotent retention, and honest status reporting (`connected`, `unconfigured`, `authentication_failed`, `bank_unavailable`, `no_relevant_memories`, `retain_successful`, `recall_successful`, `operation_failed`).
- **Vendor Intelligence Agent** — Gathers authoritative invoice/PO evidence, recalls relevant Hindsight vendor memories, calls Groq with prompt-injection-hardened context, and validates output with Zod (`human_approval_required: true`).
- **Human Exception Center** — Side-by-side expected vs. observed evidence, required audit explanation, resolution history, and retention of human-confirmed decisions into Hindsight.

## Tech Stack

- **Frontend / Backend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React, Zod
- **Database & Storage**: Supabase PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security
- **Persistent Memory**: `@vectorize-io/hindsight-client`
- **AI Inference**: `groq-sdk`
- **Financial Math**: `decimal.js`
- **Document Processing**: `pdf-parse`
- **Testing**: Vitest

## Documentation

- [System Architecture](docs/architecture.md)
- [Database Design](docs/database-design.md)
- [Hindsight Persistent Memory](docs/hindsight-memory.md)
- [API Design](docs/api-design.md)
- [Security Considerations](docs/security.md)
- [Live Demonstration Guide](docs/demo-guide.md)

## Quick Start

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   Copy `.env.example` to `.env.local` and supply your server credentials:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=
   HINDSIGHT_BASE_URL=
   HINDSIGHT_API_KEY=
   GROQ_API_KEY=
   GROQ_MODEL=llama-3.3-70b-versatile
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   ```

   Without Supabase credentials, VENDORWISE falls back to the clearly labeled **synthetic demo dataset** (`Starkven Demonstration Finance`, `Alpha Components`, `PO-1021`) so you can run the UI locally. **Hindsight is never simulated**—without `HINDSIGHT_API_KEY`, memory operations honestly report `unconfigured`.

3. **Apply database schema (when using Supabase)**

   Run [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) and optionally [`supabase/seed.sql`](supabase/seed.sql) in your Supabase project.

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open http://localhost:3000.

## Quality & Tests

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

To run the live Hindsight Cloud integration test (requires `HINDSIGHT_API_KEY`):

```bash
npm run test:integration:hindsight
```

## Security Notes

- `SUPABASE_SERVICE_ROLE_KEY`, `HINDSIGHT_API_KEY`, and `GROQ_API_KEY` are strictly server-only.
- Organization IDs and Hindsight bank IDs are derived server-side from the authenticated user's profile.
- Uploaded invoice text and recalled memories are sanitized and treated as untrusted data.

## Known Limitations

- Scanned image-only PDFs are flagged as `ocr_required` rather than OCR-processed in this MVP.
- When `SUPABASE_SERVICE_ROLE_KEY` / Supabase Auth are not yet configured, auth pages serve as UI entrypoints into the synthetic demo workspace.
