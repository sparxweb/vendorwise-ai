# VENDORWISE — CI Extraction Failure Repair Report

**Repository:** `https://github.com/sparxweb/vendorwise-ai`  
**Branch:** `main`  
**Failing commit:** `c2168cf0fbc608a2bdc3cd1ae9f004b1983767b2`  
**Workflow:** `.github/workflows/ci.yml` (`verify` job → `Unit tests (Vitest)`)

---

## 1. Root Cause

In `src/services/extraction.service.ts`, the purchase-order regex lacked a leading word boundary (`\b`) and allowed optional punctuation/whitespace across newlines:

```ts
/(?:purchase\s*order|p\.?o\.?)\s*(?:no\.?|number|#)?\s*[:\-]?\s*([A-Z0-9\-\/]{3,40})/i
```

Because `p\.?o\.?` was unanchored, it matched the substring `"po"` inside **`Alpha Com[po]nents`**, capturing **`"nents"`** instead of **`"PO-1021"`**.

A full audit of all other extraction regexes revealed the same missing `\b` word-boundary and cross-line `\s*` pattern risk across `invoiceNumber`, `vendorName`, `taxReg` (`tin` inside words like `Listing`), `invoiceDate`, `dueDate`, `currency`, `subtotal`, `taxAmount` (`vat` inside `Private`), and `totalAmount`.

---

## 2. Permanent Fix Applied

### `src/services/extraction.service.ts`
- Normalized CRLF line endings (`\r\n` / `\r` → `\n`).
- Replaced cross-line `\s*` between labels and values with horizontal-only `[ \t]*`.
- Added strict `\b` word boundaries to every label matcher.
- Split purchase-order matching into two explicit patterns:
  1. Full label: `Purchase Order`, `Purchase Order No.`, `Purchase Order Number`, `Purchase Order #`
  2. Abbreviated label: `PO` / `P.O.` requiring either an explicit qualifier (`No.`, `Number`, `#`) or separator (`:` / `-`).
- Anchored `vendorName` to start-of-line (`(?:^|\n)`).
- Added negative lookahead `(?!\w)` on `taxAmount` (`gst` / `vat`) and bounded identifier tokens on `invoiceNumber`, `poNumber`, and `taxReg`.

### `tests/unit/extraction.test.ts`
- Retained the original `Alpha Components` / `PO-1021` test unmodified.
- Added regression tests for:
  - Ordinary words containing PO/VAT/TIN substrings (`Alpha Components Private Limited`, `Portfolio Operations`, `Postpaid Services`, `Listing Reference`).
  - Purchase-order label formats (`PO No:`, `P.O. Number:`, `Purchase Order #`, `P.O.:`).
  - Empty PO label followed by next line (`Purchase Order:\nInvoice Date: 2026-12-19` → `po_number: null`).
  - Indian comma-formatted amounts and decimal paise (`1,25,000.50`, `1,47,500.59`).
  - Prompt-injection sanitization preserving legitimate invoice fields.

---

## 3. Local Verification Results

| Command | Result |
| --- | --- |
| `npm run typecheck` | **Passed** (`tsc --noEmit`, exit 0) |
| `npm run lint` | **Passed** (`eslint .`, zero errors/warnings) |
| `npm test` | **Passed** — **6 test files passed, 1 skipped (28 passed, 1 skipped)** |
| `tests/unit/extraction.test.ts` | **Passed (8/8 tests)** |
| `npm run build` | **Passed** (Next.js 15.5.31, **28/28 routes**) |

---

## 4. Next Step

Commit and push to `origin/main` so GitHub Actions re-runs the full `verify` workflow (`npm ci`, `typecheck`, `lint`, `npm test`, `npm run build`).
