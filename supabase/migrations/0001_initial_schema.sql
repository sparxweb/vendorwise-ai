-- VENDORWISE Initial Schema Migration
-- Multi-tenant Accounts Payable Exception & Payment Intelligence Database
-- All tables enforce Row Level Security (RLS) scoped to the authenticated user's organization.

create extension if not exists "pgcrypto";

-- Organizations
create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  default_currency text not null default 'INR',
  hindsight_bank_id text unique,
  matching_price_tolerance_pct numeric(6, 4) not null default 0.0000,
  matching_amount_tolerance numeric(18, 4) not null default 0.0000,
  created_at timestamptz not null default now()
);

-- User Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null default 'ap_analyst' check (role in ('admin', 'finance_manager', 'ap_analyst', 'viewer')),
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_org on public.profiles(organization_id);

-- Vendors
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  vendor_code text not null,
  vendor_name text not null,
  email text,
  tax_registration_number text,
  default_payment_terms text not null default 'Net 30',
  currency text not null default 'INR',
  status text not null default 'active' check (status in ('active', 'under_review', 'suspended')),
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, vendor_code)
);

create index if not exists idx_vendors_org on public.vendors(organization_id);
create index if not exists idx_vendors_status on public.vendors(organization_id, status);

-- Purchase Orders
create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  po_number text not null,
  order_date date not null,
  delivery_date date,
  payment_terms text not null default 'Net 30',
  currency text not null default 'INR',
  subtotal numeric(18, 4) not null default 0,
  tax_amount numeric(18, 4) not null default 0,
  total_amount numeric(18, 4) not null default 0,
  status text not null default 'approved' check (status in ('draft', 'approved', 'partially_invoiced', 'closed', 'cancelled')),
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now(),
  unique (organization_id, po_number)
);

create index if not exists idx_po_org_vendor on public.purchase_orders(organization_id, vendor_id);

-- Purchase Order Items
create table if not exists public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  item_description text not null,
  quantity numeric(18, 4) not null,
  unit_price numeric(18, 4) not null,
  tax_rate numeric(7, 4) not null default 0,
  line_total numeric(18, 4) not null
);

create index if not exists idx_po_items_po on public.purchase_order_items(purchase_order_id);

-- Invoices
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  purchase_order_id uuid references public.purchase_orders(id) on delete set null,
  po_number_raw text,
  invoice_number text not null,
  invoice_date date not null,
  due_date date,
  payment_terms text,
  currency text not null default 'INR',
  subtotal numeric(18, 4) not null default 0,
  tax_amount numeric(18, 4) not null default 0,
  total_amount numeric(18, 4) not null default 0,
  original_file_path text,
  extraction_status text not null default 'manual' check (extraction_status in ('extracted', 'manual', 'ocr_required', 'failed')),
  processing_status text not null default 'pending_review' check (processing_status in ('matched', 'exception_open', 'pending_review', 'resolved', 'rejected')),
  allow_duplicate_override boolean not null default false,
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now()
);

-- Organization-aware uniqueness for vendor + invoice_number, unless explicitly reviewed as override
create unique index if not exists idx_invoices_org_vendor_number_unique
  on public.invoices(organization_id, vendor_id, lower(invoice_number))
  where allow_duplicate_override = false;

create index if not exists idx_invoices_org on public.invoices(organization_id, created_at desc);
create index if not exists idx_invoices_vendor on public.invoices(vendor_id);
create index if not exists idx_invoices_status on public.invoices(organization_id, processing_status);

-- Invoice Line Items
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  item_description text not null,
  quantity numeric(18, 4) not null,
  unit_price numeric(18, 4) not null,
  tax_rate numeric(7, 4) not null default 0,
  line_total numeric(18, 4) not null
);

create index if not exists idx_invoice_items_inv on public.invoice_items(invoice_id);

-- Invoice Exceptions
create table if not exists public.invoice_exceptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  exception_type text not null check (
    exception_type in (
      'unit_price_mismatch',
      'quantity_mismatch',
      'unexpected_line_item',
      'missing_po_reference',
      'duplicate_invoice',
      'currency_mismatch',
      'tax_calculation_mismatch',
      'total_amount_mismatch',
      'payment_terms_mismatch'
    )
  ),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  description text not null,
  expected_value text,
  observed_value text,
  variance numeric(18, 4),
  source_evidence jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_exceptions_org_status on public.invoice_exceptions(organization_id, status);
create index if not exists idx_exceptions_invoice on public.invoice_exceptions(invoice_id);

-- Exception Resolutions (strictly human-recorded)
create table if not exists public.exception_resolutions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  exception_id uuid not null references public.invoice_exceptions(id) on delete cascade,
  decision text not null check (
    decision in (
      'confirmed_vendor_error',
      'approved_contractual_variation',
      'vendor_clarification_requested',
      'duplicate_invoice_confirmed',
      'false_positive',
      'other_reviewed_outcome'
    )
  ),
  explanation text not null,
  resolved_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_resolutions_exception on public.exception_resolutions(exception_id);

-- Vendor Memory Events (application-side ledger linked to Hindsight operations)
create table if not exists public.vendor_memory_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  source_invoice_id uuid references public.invoices(id) on delete set null,
  source_exception_id uuid references public.invoice_exceptions(id) on delete set null,
  source_resolution_id uuid references public.exception_resolutions(id) on delete set null,
  hindsight_bank_id text not null,
  hindsight_operation_reference text,
  idempotency_key text not null unique,
  event_type text not null check (event_type in ('retain', 'recall', 'reflect')),
  retain_status text not null check (
    retain_status in (
      'pending',
      'retain_successful',
      'recall_successful',
      'unconfigured',
      'authentication_failed',
      'bank_unavailable',
      'no_relevant_memories',
      'operation_failed'
    )
  ),
  summary text,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_memory_events_org on public.vendor_memory_events(organization_id, created_at desc);
create index if not exists idx_memory_events_vendor on public.vendor_memory_events(vendor_id, created_at desc);

-- Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_org on public.audit_logs(organization_id, created_at desc);

-- Helper function: derive current authenticated user's organization_id securely
create or replace function public.current_user_organization_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from public.profiles
  where id = auth.uid()
  limit 1;
$$;

-- Enable Row Level Security across all tables
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.vendors enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_items enable row level security;
alter table public.invoice_exceptions enable row level security;
alter table public.exception_resolutions enable row level security;
alter table public.vendor_memory_events enable row level security;
alter table public.audit_logs enable row level security;

-- RLS Policies
create policy "Users view own organization"
  on public.organizations for select
  using (id = public.current_user_organization_id());

create policy "Users view profiles in own organization"
  on public.profiles for select
  using (organization_id = public.current_user_organization_id());

create policy "Users update own profile"
  on public.profiles for update
  using (id = auth.uid());

create policy "Org members manage vendors"
  on public.vendors for all
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());

create policy "Org members manage purchase orders"
  on public.purchase_orders for all
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());

create policy "Org members manage PO items"
  on public.purchase_order_items for all
  using (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id
        and po.organization_id = public.current_user_organization_id()
    )
  )
  with check (
    exists (
      select 1 from public.purchase_orders po
      where po.id = purchase_order_id
        and po.organization_id = public.current_user_organization_id()
    )
  );

create policy "Org members manage invoices"
  on public.invoices for all
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());

create policy "Org members manage invoice items"
  on public.invoice_items for all
  using (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_id
        and inv.organization_id = public.current_user_organization_id()
    )
  )
  with check (
    exists (
      select 1 from public.invoices inv
      where inv.id = invoice_id
        and inv.organization_id = public.current_user_organization_id()
    )
  );

create policy "Org members manage invoice exceptions"
  on public.invoice_exceptions for all
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());

create policy "Org members manage exception resolutions"
  on public.exception_resolutions for all
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());

create policy "Org members view and insert memory events"
  on public.vendor_memory_events for all
  using (organization_id = public.current_user_organization_id())
  with check (organization_id = public.current_user_organization_id());

create policy "Org members view and insert audit logs"
  on public.audit_logs for select
  using (organization_id = public.current_user_organization_id());

create policy "Org members insert audit logs"
  on public.audit_logs for insert
  with check (organization_id = public.current_user_organization_id());

-- Private storage bucket for uploaded invoice PDFs (run in Supabase Storage)
insert into storage.buckets (id, name, public)
values ('invoice-documents', 'invoice-documents', false)
on conflict (id) do nothing;
