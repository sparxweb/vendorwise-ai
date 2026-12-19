-- VENDORWISE Reliability Migration: Outbox/Retry columns for Hindsight Memory Events
-- Safe and idempotent to run on both fresh and existing databases.

alter table public.vendor_memory_events
  add column if not exists attempt_count integer not null default 1,
  add column if not exists last_attempted_at timestamptz not null default now(),
  add column if not exists payload_snapshot jsonb not null default '{}'::jsonb;

-- Allow retrying failed/unconfigured retains efficiently
create index if not exists idx_memory_events_retry
  on public.vendor_memory_events(organization_id, event_type, retain_status)
  where retain_status in ('pending', 'operation_failed', 'bank_unavailable', 'unconfigured');

-- Ensure invoice exception types include subtotal_mismatch
alter table public.invoice_exceptions
  drop constraint if exists invoice_exceptions_exception_type_check;

alter table public.invoice_exceptions
  add constraint invoice_exceptions_exception_type_check
  check (
    exception_type in (
      'unit_price_mismatch',
      'quantity_mismatch',
      'unexpected_line_item',
      'missing_po_reference',
      'duplicate_invoice',
      'currency_mismatch',
      'tax_calculation_mismatch',
      'subtotal_mismatch',
      'total_amount_mismatch',
      'payment_terms_mismatch'
    )
  );
