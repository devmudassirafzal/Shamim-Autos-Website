import { formatPaisa, type Paisa } from './money';

// Every price rule in one place, without a database, so the same tested code prices the cart,
// the checkout and the saved order.

export type CouponRule = {
  code: string;
  type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
  value: number;
  minOrderPaisa: number | null;
  maxDiscountPaisa: number | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  usedCount: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  /** When either list has ids, only matching items count towards the discount. */
  categoryIds?: string[];
  productIds?: string[];
};

export const isRestricted = (coupon: Pick<CouponRule, 'categoryIds' | 'productIds'>) =>
  Boolean(coupon.categoryIds?.length || coupon.productIds?.length);

/**
 * The part of the cart a restricted coupon applies to. `categoryPath` holds the item's category and every
 * category above it, so a coupon for "Lighting" also covers "LED headlights".
 */
export function eligibleSubtotal(
  coupon: Pick<CouponRule, 'categoryIds' | 'productIds'>,
  lines: { productId: string; categoryPath: string[]; total: Paisa }[],
): Paisa {
  if (!isRestricted(coupon)) return lines.reduce((sum, line) => sum + line.total, 0);
  const products = new Set(coupon.productIds);
  const categories = new Set(coupon.categoryIds);
  return lines
    .filter((line) => products.has(line.productId) || line.categoryPath.some((id) => categories.has(id)))
    .reduce((sum, line) => sum + line.total, 0);
}

export type CouponResult =
  { ok: true; code: string; discount: Paisa; freeShipping: boolean } | { ok: false; message: string };

export function applyCoupon(
  coupon: CouponRule | null,
  subtotal: Paisa,
  {
    now = new Date(),
    usedByCustomer = 0,
    eligible = subtotal,
  }: {
    now?: Date;
    usedByCustomer?: number;
    /** From eligibleSubtotal, for restricted coupons. */ eligible?: Paisa;
  } = {},
): CouponResult {
  const fail = (message: string): CouponResult => ({ ok: false, message });
  if (!coupon || !coupon.isActive || (coupon.startsAt && coupon.startsAt > now))
    return fail('This code is not valid. Check the spelling and try again.');
  if (coupon.endsAt && coupon.endsAt <= now) return fail('This code has expired.');
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit)
    return fail('This code has been used up.');
  if (coupon.perCustomerLimit !== null && usedByCustomer >= coupon.perCustomerLimit)
    return fail('You have already used this code.');
  if (coupon.minOrderPaisa && subtotal < coupon.minOrderPaisa)
    return fail(`Add ${formatPaisa(coupon.minOrderPaisa - subtotal)} more to use this code.`);
  if (isRestricted(coupon) && eligible <= 0)
    return fail("This code doesn't apply to the items in your cart.");

  if (coupon.type === 'FREE_SHIPPING')
    return { ok: true, code: coupon.code, discount: 0, freeShipping: true };

  // A percentage is rounded down to a whole rupee, so totals stay easy to pay in cash.
  // A restricted code discounts only the items it covers; the minimum order still counts the whole cart.
  const base = isRestricted(coupon) ? Math.min(eligible, subtotal) : subtotal;
  const raw = coupon.type === 'PERCENT' ? Math.floor((base * coupon.value) / 10_000) * 100 : coupon.value;
  const discount = Math.min(raw, coupon.maxDiscountPaisa ?? Infinity, base);
  return { ok: true, code: coupon.code, discount, freeShipping: false };
}

export type RateRule = {
  id: string;
  /** The rate is only offered when the goods cost at least this much, for value bands. */
  minOrderPaisa?: number | null;
  maxWeightGrams: number | null;
  pricePaisa: number;
  extraKgPaisa: number;
  freeAbovePaisa: number | null;
  minDays: number;
  maxDays: number;
};

export type ShippingQuote = {
  rateId: string;
  price: Paisa;
  /** What it would cost without free delivery. */
  fullPrice: Paisa;
  freeAbove: Paisa | null;
  /** How much more to spend for free delivery. 0 when it is already free. */
  missingForFree: Paisa | null;
  minDays: number;
  maxDays: number;
};

const ratePrice = (rate: RateRule, weightGrams: number) => {
  const extra = rate.maxWeightGrams === null ? 0 : Math.max(weightGrams - rate.maxWeightGrams, 0);
  return rate.pricePaisa + Math.ceil(extra / 1000) * rate.extraKgPaisa;
};

/** Cheapest rate that takes the parcel. Null when the zone cannot take it at all. */
export function quoteShipping(
  rates: RateRule[],
  {
    goodsValue,
    weightGrams,
    freeShipping = false,
  }: { goodsValue: Paisa; weightGrams: number; freeShipping?: boolean },
): ShippingQuote | null {
  const usable = rates.filter(
    (rate) =>
      (rate.minOrderPaisa == null || goodsValue >= rate.minOrderPaisa) &&
      (rate.maxWeightGrams === null || weightGrams <= rate.maxWeightGrams || rate.extraKgPaisa > 0),
  );
  const isFree = (rate: RateRule) =>
    freeShipping || (rate.freeAbovePaisa !== null && goodsValue >= rate.freeAbovePaisa);
  const cost = (rate: RateRule) => (isFree(rate) ? 0 : ratePrice(rate, weightGrams));
  const [rate] = usable.sort((a, b) => cost(a) - cost(b) || a.maxDays - b.maxDays);
  if (!rate) return null;

  return {
    rateId: rate.id,
    price: cost(rate),
    fullPrice: ratePrice(rate, weightGrams),
    freeAbove: rate.freeAbovePaisa,
    missingForFree: isFree(rate) ? 0 : rate.freeAbovePaisa === null ? null : rate.freeAbovePaisa - goodsValue,
    minDays: rate.minDays,
    maxDays: rate.maxDays,
  };
}

/** Null when cash is fine; otherwise the reason to show. `total` includes the COD fee. */
export const codProblem = (total: Paisa, maxCod: Paisa | null): string | null =>
  maxCod !== null && total > maxCod
    ? `Cash on Delivery is available up to ${formatPaisa(maxCod)}. Please choose another way to pay.`
    : null;

export const orderTotal = (parts: {
  subtotal: Paisa;
  discount: Paisa;
  shipping: Paisa;
  codFee: Paisa;
}): Paisa => parts.subtotal - parts.discount + parts.shipping + parts.codFee;

/** What can really be sold of the quantity asked for. */
export function reserve(
  wanted: number,
  stock: number,
): { quantity: number; issue: 'sold-out' | 'reduced' | null } {
  if (stock <= 0) return { quantity: 0, issue: 'sold-out' };
  return wanted > stock ? { quantity: stock, issue: 'reduced' } : { quantity: wanted, issue: null };
}

/** What staff enter for a variant's price. */
export type PriceSchedule = {
  regularPaisa: Paisa;
  salePaisa: Paisa | null;
  saleStartsAt: Date | null;
  saleEndsAt: Date | null;
};

/** A sale runs when its price is lower than the usual one and now is inside its dates (either may be empty). */
export const saleRunning = (price: PriceSchedule, now = new Date()) =>
  price.salePaisa !== null &&
  price.salePaisa < price.regularPaisa &&
  (!price.saleStartsAt || price.saleStartsAt <= now) &&
  (!price.saleEndsAt || price.saleEndsAt > now);

/** The price the shop shows and charges now, and the usual price to strike through during a sale. */
export const currentPrice = (price: PriceSchedule, now = new Date()) =>
  saleRunning(price, now)
    ? { pricePaisa: price.salePaisa!, compareAtPaisa: price.regularPaisa }
    : { pricePaisa: price.regularPaisa, compareAtPaisa: null };

export type PriceChange = { kind: 'percent' | 'fixed'; direction: 'up' | 'down'; amount: number };

/**
 * A bulk price change. Percentages round to whole rupees, so prices stay tidy; a fixed amount is in paisa.
 * Never goes below Rs 1.
 */
export function adjustPrice(price: Paisa, change: PriceChange): Paisa {
  const sign = change.direction === 'up' ? 1 : -1;
  const next =
    change.kind === 'percent'
      ? Math.round((price * (100 + sign * change.amount)) / 100 / 100) * 100
      : price + sign * change.amount;
  return Math.max(100, next);
}
