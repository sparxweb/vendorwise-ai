import Decimal from "decimal.js";
import {
  calculateDocumentTotals,
  calculateLineTotals,
  formatCurrency,
  moneyDiff,
  moneyEqual,
  roundMoney,
  toDecimal,
} from "@/lib/financial/money";
import type {
  ExceptionSeverity,
  ExceptionType,
  Invoice,
  LineItem,
  PurchaseOrder,
} from "@/types/domain";

export interface MatchingTolerances {
  priceTolerancePct: number;
  amountTolerance: number;
}

export interface GeneratedException {
  exception_type: ExceptionType;
  severity: ExceptionSeverity;
  description: string;
  expected_value: string | null;
  observed_value: string | null;
  variance: number | null;
  source_evidence: Record<string, unknown>;
}

export interface MatchInvoiceInput {
  invoice: {
    invoice_number: string;
    vendor_id: string;
    currency: string;
    subtotal: number;
    tax_amount: number;
    total_amount: number;
    payment_terms?: string | null;
    po_number_raw?: string | null;
    items: LineItem[];
  };
  purchaseOrder: (PurchaseOrder & { items: LineItem[] }) | null;
  existingInvoiceNumbersForVendor: string[];
  tolerances?: MatchingTolerances;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function severityForVariance(absVariance: Decimal, baseAmount: Decimal): ExceptionSeverity {
  if (baseAmount.lte(0)) return absVariance.gt(0) ? "medium" : "low";
  const pct = absVariance.div(baseAmount).mul(100);
  if (pct.gte(15) || absVariance.gte(10000)) return "critical";
  if (pct.gte(5) || absVariance.gte(2500)) return "high";
  if (pct.gt(0)) return "medium";
  return "low";
}

/**
 * Deterministic financial matching engine.
 * Completely independent from the LLM.
 * Uses decimal.js for all monetary comparisons and never classifies a mismatch as fraud.
 */
export function runDeterministicMatching(input: MatchInvoiceInput): GeneratedException[] {
  const { invoice, purchaseOrder, existingInvoiceNumbersForVendor } = input;
  const tolerances: MatchingTolerances = input.tolerances ?? {
    priceTolerancePct: 0,
    amountTolerance: 0,
  };
  const currency = invoice.currency.toUpperCase();
  const exceptions: GeneratedException[] = [];

  // 1. Duplicate invoice detection (case-insensitive within same org + vendor)
  const normalizedInvNum = normalizeText(invoice.invoice_number);
  const duplicateMatch = existingInvoiceNumbersForVendor.some(
    (existing) => normalizeText(existing) === normalizedInvNum
  );
  if (duplicateMatch) {
    exceptions.push({
      exception_type: "duplicate_invoice",
      severity: "critical",
      description: `Invoice number ${invoice.invoice_number} already exists for this vendor. Verify whether this is a duplicate submission or an authorized reuse.`,
      expected_value: "Unique invoice number per vendor",
      observed_value: invoice.invoice_number,
      variance: null,
      source_evidence: {
        invoice_number: invoice.invoice_number,
        vendor_id: invoice.vendor_id,
      },
    });
  }

  // 2. Arithmetic checks on invoice itself (subtotal & tax vs computed line items)
  const computed = calculateDocumentTotals(invoice.items, currency);
  const declaredSubtotal = roundMoney(invoice.subtotal, currency);
  const computedSubtotal = roundMoney(computed.subtotal, currency);
  if (!moneyEqual(declaredSubtotal, computedSubtotal, currency, tolerances.amountTolerance)) {
    const subVariance = moneyDiff(declaredSubtotal, computedSubtotal, currency);
    exceptions.push({
      exception_type: "subtotal_mismatch",
      severity: severityForVariance(subVariance.abs(), computedSubtotal),
      description: `Declared subtotal (${formatCurrency(declaredSubtotal.toNumber(), currency)}) differs from computed line-item subtotal (${formatCurrency(computedSubtotal.toNumber(), currency)}).`,
      expected_value: formatCurrency(computedSubtotal.toNumber(), currency),
      observed_value: formatCurrency(declaredSubtotal.toNumber(), currency),
      variance: subVariance.toNumber(),
      source_evidence: {
        currency,
        computed_subtotal: computedSubtotal.toNumber(),
        declared_subtotal: declaredSubtotal.toNumber(),
      },
    });
  }

  const declaredTax = roundMoney(invoice.tax_amount, currency);
  const computedTax = roundMoney(computed.taxAmount, currency);
  if (!moneyEqual(declaredTax, computedTax, currency, tolerances.amountTolerance)) {
    const taxVariance = moneyDiff(declaredTax, computedTax, currency);
    exceptions.push({
      exception_type: "tax_calculation_mismatch",
      severity: severityForVariance(taxVariance.abs(), computedTax),
      description: `Declared tax (${formatCurrency(declaredTax.toNumber(), currency)}) differs from computed line-item tax (${formatCurrency(computedTax.toNumber(), currency)}).`,
      expected_value: formatCurrency(computedTax.toNumber(), currency),
      observed_value: formatCurrency(declaredTax.toNumber(), currency),
      variance: taxVariance.toNumber(),
      source_evidence: {
        currency,
        computed_tax: computedTax.toNumber(),
        declared_tax: declaredTax.toNumber(),
      },
    });
  }

  // 3. Missing PO reference
  if (!purchaseOrder) {
    exceptions.push({
      exception_type: "missing_po_reference",
      severity: "high",
      description: invoice.po_number_raw
        ? `Referenced purchase order "${invoice.po_number_raw}" could not be found for this vendor.`
        : "Invoice does not reference an approved purchase order.",
      expected_value: "Approved Purchase Order",
      observed_value: invoice.po_number_raw || "None",
      variance: null,
      source_evidence: {
        po_number_raw: invoice.po_number_raw || null,
      },
    });
    return exceptions;
  }

  // 4. Currency mismatch
  if (purchaseOrder.currency.toUpperCase() !== currency) {
    exceptions.push({
      exception_type: "currency_mismatch",
      severity: "high",
      description: `Invoice currency (${currency}) does not match purchase order currency (${purchaseOrder.currency}).`,
      expected_value: purchaseOrder.currency.toUpperCase(),
      observed_value: currency,
      variance: null,
      source_evidence: {
        po_number: purchaseOrder.po_number,
        po_currency: purchaseOrder.currency,
        invoice_currency: currency,
      },
    });
    return exceptions;
  }

  // 5. Payment terms mismatch
  if (
    invoice.payment_terms &&
    purchaseOrder.payment_terms &&
    normalizeText(invoice.payment_terms) !== normalizeText(purchaseOrder.payment_terms)
  ) {
    exceptions.push({
      exception_type: "payment_terms_mismatch",
      severity: "low",
      description: `Invoice payment terms (${invoice.payment_terms}) differ from approved PO terms (${purchaseOrder.payment_terms}).`,
      expected_value: purchaseOrder.payment_terms,
      observed_value: invoice.payment_terms,
      variance: null,
      source_evidence: {
        po_number: purchaseOrder.po_number,
        po_payment_terms: purchaseOrder.payment_terms,
        invoice_payment_terms: invoice.payment_terms,
      },
    });
  }

  // 6. Line-item comparison (unit price, quantity, unexpected line items)
  const poItems = purchaseOrder.items || [];
  const remainingPoItems = [...poItems];

  for (const invItem of invoice.items) {
    const invDescNorm = normalizeText(invItem.item_description);
    let poIndex = remainingPoItems.findIndex(
      (pi) => normalizeText(pi.item_description) === invDescNorm
    );
    // Fallback for single-item PO matched against single-item invoice
    if (poIndex === -1 && invoice.items.length === 1 && remainingPoItems.length === 1) {
      poIndex = 0;
    }

    if (poIndex === -1) {
      exceptions.push({
        exception_type: "unexpected_line_item",
        severity: "medium",
        description: `Line item "${invItem.item_description}" on invoice ${invoice.invoice_number} is not present on ${purchaseOrder.po_number}.`,
        expected_value: "Item listed on approved PO",
        observed_value: invItem.item_description,
        variance: roundMoney(
          calculateLineTotals(invItem.quantity, invItem.unit_price, 0, currency).lineSubtotal,
          currency
        ).toNumber(),
        source_evidence: {
          po_number: purchaseOrder.po_number,
          item_description: invItem.item_description,
        },
      });
      continue;
    }

    const [poItem] = remainingPoItems.splice(poIndex, 1);

    // Quantity check
    const invQty = toDecimal(invItem.quantity);
    const poQty = toDecimal(poItem.quantity);
    if (!invQty.eq(poQty)) {
      const qtyDiff = invQty.minus(poQty);
      exceptions.push({
        exception_type: "quantity_mismatch",
        severity: qtyDiff.abs().gt(poQty.mul(0.1)) ? "high" : "medium",
        description: `Quantity for "${invItem.item_description}" (${invQty.toString()}) differs from PO ${purchaseOrder.po_number} (${poQty.toString()}).`,
        expected_value: poQty.toString(),
        observed_value: invQty.toString(),
        variance: qtyDiff.toNumber(),
        source_evidence: {
          po_number: purchaseOrder.po_number,
          item_description: invItem.item_description,
          expected_qty: poQty.toNumber(),
          observed_qty: invQty.toNumber(),
        },
      });
    }

    // Unit price check (decimal-safe with configurable tolerance %)
    const invPrice = roundMoney(invItem.unit_price, currency);
    const poPrice = roundMoney(poItem.unit_price, currency);
    const allowedPriceDiff = roundMoney(
      poPrice.mul(toDecimal(tolerances.priceTolerancePct).div(100)),
      currency
    );

    if (!moneyEqual(invPrice, poPrice, currency, allowedPriceDiff)) {
      const unitVariance = moneyDiff(invPrice, poPrice, currency);
      const merchandiseVariance = roundMoney(unitVariance.mul(invQty), currency);
      exceptions.push({
        exception_type: "unit_price_mismatch",
        severity: severityForVariance(merchandiseVariance.abs(), poPrice.mul(poQty)),
        description: `Unit price for "${invItem.item_description}" (${formatCurrency(invPrice.toNumber(), currency)}) exceeds or differs from approved PO ${purchaseOrder.po_number} unit price (${formatCurrency(poPrice.toNumber(), currency)}). Difference: ${formatCurrency(unitVariance.toNumber(), currency)}/unit (${formatCurrency(merchandiseVariance.toNumber(), currency)} merchandise variance).`,
        expected_value: `${formatCurrency(poPrice.toNumber(), currency)} / unit`,
        observed_value: `${formatCurrency(invPrice.toNumber(), currency)} / unit`,
        variance: merchandiseVariance.toNumber(),
        source_evidence: {
          po_number: purchaseOrder.po_number,
          item_description: invItem.item_description,
          expected_unit_price: poPrice.toNumber(),
          observed_unit_price: invPrice.toNumber(),
          unit_variance: unitVariance.toNumber(),
          quantity: invQty.toNumber(),
          merchandise_variance: merchandiseVariance.toNumber(),
        },
      });
    }
  }

  // 7. Total amount check (merchandise subtotal & grand total vs PO)
  const expectedTotal = roundMoney(purchaseOrder.total_amount, currency);
  const observedTotal = roundMoney(invoice.total_amount, currency);
  const hasLineMismatch = exceptions.some(
    (e) => e.exception_type === "unit_price_mismatch" || e.exception_type === "quantity_mismatch"
  );

  if (
    !hasLineMismatch &&
    !moneyEqual(observedTotal, expectedTotal, currency, tolerances.amountTolerance)
  ) {
    const totalVariance = moneyDiff(observedTotal, expectedTotal, currency);
    exceptions.push({
      exception_type: "total_amount_mismatch",
      severity: severityForVariance(totalVariance.abs(), expectedTotal),
      description: `Invoice total (${formatCurrency(observedTotal.toNumber(), currency)}) differs from PO ${purchaseOrder.po_number} total (${formatCurrency(expectedTotal.toNumber(), currency)}).`,
      expected_value: formatCurrency(expectedTotal.toNumber(), currency),
      observed_value: formatCurrency(observedTotal.toNumber(), currency),
      variance: totalVariance.toNumber(),
      source_evidence: {
        po_number: purchaseOrder.po_number,
        expected_total: expectedTotal.toNumber(),
        observed_total: observedTotal.toNumber(),
      },
    });
  }

  return exceptions;
}

export function buildMatchSummary(invoice: Invoice, po: PurchaseOrder | null): string {
  if (!po) {
    return `Invoice ${invoice.invoice_number} (${formatCurrency(invoice.total_amount, invoice.currency)}) has no linked Purchase Order.`;
  }
  return `Invoice ${invoice.invoice_number} (${formatCurrency(invoice.total_amount, invoice.currency)}) compared against ${po.po_number} (${formatCurrency(po.total_amount, po.currency)}).`;
}
