import Decimal from 'decimal.js';

Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP });

export function D(val: string | number | Decimal | undefined | null): Decimal {
  if (val === undefined || val === null || val === '') {
    return new Decimal(0);
  }
  try {
    return new Decimal(val);
  } catch {
    return new Decimal(0);
  }
}

export function roundMoney(val: string | number | Decimal, decimals = 2): string {
  return D(val).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals);
}

export function roundRate(val: string | number | Decimal, decimals = 4): string {
  return D(val).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toFixed(decimals);
}

export function formatMoney(
  val: string | number | Decimal | undefined | null,
  currency = 'EGP',
  decimals = 2
): string {
  const num = D(val).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP).toNumber();
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
  return currency ? `${formatted} ${currency}` : formatted;
}

export function isBalanced(totalDebit: string | number | Decimal, totalCredit: string | number | Decimal): boolean {
  const diff = D(totalDebit).minus(D(totalCredit)).abs();
  const sum = D(totalDebit).plus(D(totalCredit));
  return diff.lte(new Decimal('0.005')) && sum.gt(0);
}
