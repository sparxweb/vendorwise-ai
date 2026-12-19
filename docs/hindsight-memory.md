# Hindsight Persistent Memory Design

VENDORWISE integrates the official **`@vectorize-io/hindsight-client`** TypeScript SDK exclusively on the server via [`src/services/hindsight.service.ts`](../src/services/hindsight.service.ts).

## Operations Used

- `createBank(bankId, options)` — Idempotently provisions an isolated organization memory bank.
- `retain(bankId, content, options)` — Stores a concise, human-confirmed vendor exception resolution.
- `recall(bankId, query, options)` — Retrieves relevant historical vendor experiences before agent reasoning.
- `reflect(bankId, query, options)` — Synthesizes recurring patterns across accumulated vendor memories.

## Tenant Isolation

The client **never** supplies a `hindsight_bank_id`. The server resolves it solely from the authenticated user's `organizations.hindsight_bank_id` record (defaulting deterministically to `vendorwise-org-<org-id>` if not yet stored).

## What Gets Retained (and What Does Not)

Memories are retained **only after a human confirms a resolution** in the Exception Center.

Retained payload format:

```text
Vendor: Alpha Components
Vendor ID: 00000000-0000-0000-0000-000000000101
Source invoice: INV-2041
Source purchase order: PO-1021
Issue: unit_price_mismatch — Invoice unit price exceeded approved purchase-order unit price.
Invoice price: INR 125.00
Purchase-order price: INR 120.00
Employee resolution: vendor_clarification_requested
Explanation: Requested vendor verification on updated pricing before payment release.
Final outcome: Pending confirmation.
Event date: 2026-12-19T...
```

**Never retained**: Passwords, API keys, bank account credentials, full raw PDF contents, or unnecessary personal information.

## Idempotency

Each retained resolution generates a deterministic `idempotency_key` (`retain:<orgId>:<resolutionId>`). `vendor_memory_events` enforces uniqueness on `idempotency_key`, preventing duplicate Hindsight writes on request retries.

## Honest Status Model

`hindsight.service.ts` returns explicit statuses:

- `connected`
- `unconfigured`
- `authentication_failed`
- `bank_unavailable`
- `no_relevant_memories`
- `retain_successful`
- `recall_successful`
- `operation_failed`

The UI distinguishes between **application-side ledger event counts** (`vendor_memory_events`) and actual Hindsight responses, and never fabricates memory hits when Hindsight is unconfigured or unavailable.
