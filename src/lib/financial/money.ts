import Decimal from "decimal.js";

// Configure decimal precision for monetary operations (never rely on IEEE-754 floats)
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

const CURRENCY_DECIMALS: Record<string, number> = {
  INR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
  SGD: 2,
  JPY: 0,
  KWD: 3,
  BHD: 3,
};

export function getCurrencyDecimals(currency: string): number {
  const code = currency.trim().toUpperCase();
  return CURRENCY_DECIMALS[code] ?? 2;
}

export function toDecimal(value: number | string | Decimal): Decimal {
  if (value instanceof Decimal) return value;
  const cleaned = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
  return new Decimal(cleaned);
}

export function roundMoney(
  value: number | string | Decimal,
  currency: string = "INR"
): Decimal {
  const decimals = getCurrencyDecimals(currency);
  return toDecimal(value).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);
}

export function calculateLineTotals(
  quantity: number | string,
  unitPrice: number | string,
  taxRatePct: number | string,
  currency: string = "INR"
): {
  lineSubtotal: Decimal;
  lineTax: Decimal;
  lineTotalWithTax: Decimal;
} {
  const qty = toDecimal(quantity);
  const price = toDecimal(unitPrice);
  const rate = toDecimal(taxRatePct);

  const lineSubtotal = roundMoney(qty.mul(price), currency);
  const lineTax = roundMoney(lineSubtotal.mul(rate).div(100), currency);
  const lineTotalWithTax = roundMoney(lineSubtotal.add(lineTax), currency);

  return { lineSubtotal, lineTax, lineTotalWithTax };
}

export function calculateDocumentTotals(
  items: Array<{ quantity: number; unit_price: number; tax_rate: number }>,
  currency: string = "INR"
): {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
} {
  let subtotal = new Decimal(0);
  let taxAmount = new Decimal(0);

  for (const item of items) {
    const line = calculateLineTotals(
      item.quantity,
      item.unit_price,
      item.tax_rate,
      currency
    );
    subtotal = subtotal.add(line.lineSubtotal);
    taxAmount = taxAmount.add(line.lineTax);
  }

  subtotal = roundMoney(subtotal, currency);
  taxAmount = roundMoney(taxAmount, currency);
  const totalAmount = roundMoney(subtotal.add(taxAmount), currency);

  return {
    subtotal: subtotal.toNumber(),
    taxAmount: taxAmount.toNumber(),
    totalAmount: totalAmount.toNumber(),
  };
}

export function moneyDiff(
  observed: number | string | Decimal,
  expected: number | string | Decimal,
  currency: string = "INR"
): Decimal {
  return roundMoney(toDecimal(observed).minus(toDecimal(expected)), currency);
}

export function moneyEqual(
  a: number | string | Decimal,
  b: number | string | Decimal,
  currency: string = "INR",
  tolerance: number | string | Decimal = 0
): boolean {
  const diff = toDecimal(a).minus(toDecimal(b)).abs();
  return diff.lte(roundMoney(tolerance, currency));
}

export function formatCurrency(amount: number | string, currency: string = "INR"): string {
  const code = currency.trim().toUpperCase();
  const decimals = getCurrencyDecimals(code);
  const num = toDecimal(amount).toDecimalPlaces(decimals).toNumber();
  const locale = code === "INR" ? "en-IN" : "en-US";
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(num);
  } catch {
    return `${code} ${num.toFixed(decimals)}`;
  }
}
