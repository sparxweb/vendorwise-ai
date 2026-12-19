import { describe, expect, it } from "vitest";
import {
  calculateDocumentTotals,
  calculateLineTotals,
  moneyDiff,
  moneyEqual,
  roundMoney,
} from "@/lib/financial/money";

describe("Financial calculations (decimal-safe)", () => {
  it("avoids IEEE-754 floating-point drift on 0.1 + 0.2", () => {
    const res = calculateDocumentTotals(
      [
        { quantity: 1, unit_price: 0.1, tax_rate: 0 },
        { quantity: 1, unit_price: 0.2, tax_rate: 0 },
      ],
      "INR"
    );
    expect(res.subtotal).toBe(0.3);
    expect(res.totalAmount).toBe(0.3);
    expect(moneyEqual(res.totalAmount, 0.3, "INR")).toBe(true);
  });

  it("computes PO-1021 INR totals exactly (100 units @ ₹120, 18% GST)", () => {
    const line = calculateLineTotals(100, 120, 18, "INR");
    expect(line.lineSubtotal.toNumber()).toBe(12000);
    expect(line.lineTax.toNumber()).toBe(2160);
    expect(line.lineTotalWithTax.toNumber()).toBe(14160);
  });

  it("computes INV-2041 INR totals exactly (100 units @ ₹125, 18% GST)", () => {
    const doc = calculateDocumentTotals(
      [{ quantity: 100, unit_price: 125, tax_rate: 18 }],
      "INR"
    );
    expect(doc.subtotal).toBe(12500);
    expect(doc.taxAmount).toBe(2250);
    expect(doc.totalAmount).toBe(14750);
  });

  it("applies currency-aware rounding (JPY=0, INR=2, KWD=3)", () => {
    expect(roundMoney(123.456, "JPY").toNumber()).toBe(123);
    expect(roundMoney(123.456, "INR").toNumber()).toBe(123.46);
    expect(roundMoney(123.4567, "KWD").toNumber()).toBe(123.457);
  });

  it("calculates signed monetary variance accurately", () => {
    expect(moneyDiff(12500, 12000, "INR").toNumber()).toBe(500);
    expect(moneyDiff(11800, 12000, "INR").toNumber()).toBe(-200);
  });
});
