# API Design (`/api/v1`)

All endpoints return structured JSON with explicit error codes and HTTP status codes. Sensitive keys are never exposed in responses.

| Method & Path | Description |
| --- | --- |
| `GET /api/v1/health` | Service health check (reports configuration state without revealing secrets). |
| `GET /api/v1/dashboard` | Real aggregated KPI metrics, recent invoices, and open exceptions for the active org. |
| `GET /api/v1/vendors` | List vendors scoped to the active org. |
| `POST /api/v1/vendors` | Create a vendor record (Zod validated). |
| `GET /api/v1/vendors/[id]` | Vendor details, invoices, POs, exceptions, and memory events. |
| `GET /api/v1/purchase-orders` | List purchase orders with line items. |
| `POST /api/v1/purchase-orders` | Create a purchase order with server-calculated decimal-safe totals. |
| `GET /api/v1/invoices` | List invoices with vendor/PO references and exception counts. |
| `POST /api/v1/invoices` | Create an invoice and run the deterministic matching engine immediately. |
| `POST /api/v1/invoices/extract` | Upload a selectable-text PDF for server-side extraction and OCR detection. |
| `GET /api/v1/invoices/[id]` | Invoice details, line items, PO comparison, and generated exceptions. |
| `GET /api/v1/exceptions` | List invoice exceptions with filtering by status/severity/vendor. |
| `GET /api/v1/exceptions/[id]` | Exception details, source evidence, resolutions, and linked memory events. |
| `POST /api/v1/exceptions/[id]/resolve` | Record a human-confirmed resolution, audit log, and idempotent Hindsight `retain`. |
| `GET /api/v1/memory` | Hindsight connectivity status, bank info, and application-side `vendor_memory_events`. |
| `POST /api/v1/memory/recall` | Execute a live Hindsight `recall` scoped to the active org's bank. |
| `POST /api/v1/memory/reflect` | Execute a live Hindsight `reflect` scoped to the active org's bank. |
| `POST /api/v1/agent/query` | Run the Vendor Intelligence Agent (evidence + Hindsight recall + Groq + Zod validation). |
