/** All money in the app is an integer number of paisa. Rs 1 = 100 paisa. */
export type Paisa = number;

export function rupees(amount: number): Paisa {
  const paisa = Math.round(amount * 100);
  if (!Number.isSafeInteger(paisa)) throw new RangeError(`Invalid amount: ${amount}`);
  return paisa;
}

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2 });

/** 1250000 → "Rs 12,500". Paisa are shown only when there are any. */
export function formatPaisa(paisa: Paisa): string {
  if (!Number.isSafeInteger(paisa)) throw new RangeError(`Money must be whole paisa, got ${paisa}`);
  const amount = Math.abs(paisa) / 100;
  const text = paisa % 100 === 0 ? whole.format(amount) : exact.format(amount);
  return `${paisa < 0 ? '-' : ''}Rs ${text}`;
}

/** Whole-number discount, or null when the "was" price is not actually higher. */
export function discountPercent(price: Paisa, compareAt?: Paisa | null): number | null {
  if (!compareAt || compareAt <= price) return null;
  return Math.round(((compareAt - price) / compareAt) * 100) || null;
}

/**
 * What staff type into a price box: "12500", "12,500", "Rs 12,500.50". Returns paisa, or null when it is
 * not a price. Never goes through floating-point sums: the rupees and paisa are read as two whole numbers.
 */
export function parseRupees(text: string): Paisa | null {
  const clean = text
    .trim()
    .replace(/^rs\.?\s*/i, '')
    .replace(/,/g, '');
  const match = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(clean);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Paisa back to what goes in a price box: 1250050 → "12500.50", 1250000 → "12500". */
export const rupeesInput = (paisa: Paisa | null | undefined) =>
  paisa === null || paisa === undefined ? '' : paisa % 100 ? (paisa / 100).toFixed(2) : String(paisa / 100);
