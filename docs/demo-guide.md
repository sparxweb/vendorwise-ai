# VENDORWISE Live Demonstration Guide

> All records in this scenario are **SYNTHETIC** demonstration data. They do not represent real transactions, real customers, or measured financial savings.

## Scenario Overview

- **Organization**: Starkven Demonstration Finance
- **Currency**: INR (₹)
- **Primary Vendor**: Alpha Components (`VENDOR-ALPHA-001`)
- **Comparison Vendor** (isolation check): Beta Industrial Logistics (`VENDOR-BETA-002`)
- **Authoritative PO**: `PO-1021` — 100 units @ ₹120.00 = ₹12,000.00 (18% tax = ₹2,160.00, Total = ₹14,160.00)

## Step-by-Step Walkthrough

1. **Open VENDORWISE** — Land on the Dashboard and note the live metrics calculated from accessible records.
2. **Open Alpha Components** — Navigate to **Vendors → Alpha Components** to review `PO-1021` and its approved ₹120/unit rate.
3. **Upload or submit first invoice (`INV-2041`)** — 100 units @ ₹125.00 (merchandise ₹12,500.00 before tax).
   - The deterministic matching engine immediately flags a `unit_price_mismatch` of **₹5.00/unit** (**₹500.00** total merchandise variance).
4. **Resolve the exception** — Open **Exception Center**, inspect the invoice vs. PO evidence, choose **Vendor clarification requested**, add an explanation, and confirm.
   - The resolution is persisted, an audit log is written, and Hindsight retains the concise operational memory (when configured; otherwise `unconfigured` is honestly shown).
5. **Open a fresh AI Assistant interaction** — Navigate to **AI Assistant**.
6. **Submit a second invoice (`INV-2042`)** from Alpha Components with the same ₹125/unit price vs. `PO-1021` (₹120/unit).
7. **Ask the agent**: *"Has this vendor previously submitted a similar pricing discrepancy?"*
   - Hindsight recalls the `INV-2041` experience.
   - Groq returns a Zod-validated recommendation citing current invoice evidence, historical evidence, uncertainty, and the human approval requirement.
8. **Verify vendor isolation** — Select **Beta Industrial Logistics** and ask the same question; Alpha Components' history is not mixed in.
