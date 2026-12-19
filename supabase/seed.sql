-- VENDORWISE Synthetic Demonstration Seed Data
-- Clearly labeled SYNTHETIC data for demonstrating persistent Hindsight vendor memory.
-- Not real transactions, real customers, or measured financial savings.

-- Organization: Starkven Demonstration Finance
insert into public.organizations (id, name, default_currency, hindsight_bank_id)
values (
  '00000000-0000-0000-0000-000000000001',
  'Starkven Demonstration Finance',
  'INR',
  'vendorwise-org-starkven-demo'
)
on conflict (id) do nothing;

-- Vendors (Alpha Components + unrelated Beta Logistics to prove isolation)
insert into public.vendors (
  id, organization_id, vendor_code, vendor_name, email, tax_registration_number, default_payment_terms, currency, status, is_synthetic
)
values
  (
    '00000000-0000-0000-0000-000000000101',
    '00000000-0000-0000-0000-000000000001',
    'VENDOR-ALPHA-001',
    'Alpha Components',
    'billing@alpha-components.example',
    '27AABCA1234F1Z5',
    'Net 30',
    'INR',
    'under_review',
    true
  ),
  (
    '00000000-0000-0000-0000-000000000102',
    '00000000-0000-0000-0000-000000000001',
    'VENDOR-BETA-002',
    'Beta Industrial Logistics',
    'accounts@beta-logistics.example',
    '29AABCB5678G1Z9',
    'Net 45',
    'INR',
    'active',
    true
  )
on conflict (id) do nothing;

-- Purchase Orders
insert into public.purchase_orders (
  id, organization_id, vendor_id, po_number, order_date, delivery_date, payment_terms, currency, subtotal, tax_amount, total_amount, status, is_synthetic
)
values
  (
    '00000000-0000-0000-0000-000000000201',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000101',
    'PO-1021',
    '2026-11-01',
    '2026-11-15',
    'Net 30',
    'INR',
    12000.0000,
    2160.0000,
    14160.0000,
    'approved',
    true
  ),
  (
    '00000000-0000-0000-0000-000000000202',
    '00000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000102',
    'PO-2040',
    '2026-11-10',
    '2026-11-20',
    'Net 45',
    'INR',
    25000.0000,
    4500.0000,
    29500.0000,
    'approved',
    true
  )
on conflict (id) do nothing;

insert into public.purchase_order_items (
  id, purchase_order_id, item_description, quantity, unit_price, tax_rate, line_total
)
values
  (
    '00000000-0000-0000-0000-000000000301',
    '00000000-0000-0000-0000-000000000201',
    'Precision Aluminum Bracket',
    100.0000,
    120.0000,
    18.0000,
    12000.0000
  ),
  (
    '00000000-0000-0000-0000-000000000302',
    '00000000-0000-0000-0000-000000000202',
    'Regional Freight Pallet Service',
    10.0000,
    2500.0000,
    18.0000,
    25000.0000
  )
on conflict (id) do nothing;

-- Note: First Invoice INV-2041 (₹125/unit vs PO-1021 ₹120/unit, variance ₹500)
-- is created in the demonstration workflow or via the /api/v1/invoices endpoint
-- so the matching engine generates the exception live.
