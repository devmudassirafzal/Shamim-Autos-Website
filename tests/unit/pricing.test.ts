import { describe, expect, it } from 'vitest';
import { rupees } from '@/lib/money';
import {
  applyCoupon,
  codProblem,
  type CouponRule,
  orderTotal,
  quoteShipping,
  type RateRule,
  reserve,
} from '@/lib/pricing';

const coupon = (changes: Partial<CouponRule> = {}): CouponRule => ({
  code: 'TEST',
  type: 'PERCENT',
  value: 10,
  minOrderPaisa: null,
  maxDiscountPaisa: null,
  usageLimit: null,
  perCustomerLimit: null,
  usedCount: 0,
  startsAt: null,
  endsAt: null,
  isActive: true,
  ...changes,
});
const now = new Date('2026-12-21T10:00:00Z');
const discount = (rule: CouponRule | null, subtotal: number, options = {}) => {
  const result = applyCoupon(rule, subtotal, { now, ...options });
  return result.ok ? result.discount : result.message;
};

describe('pricing', () => {
  it('adds up the total', () => {
    expect(
      orderTotal({
        subtotal: rupees(5000),
        discount: rupees(500),
        shipping: rupees(250),
        codFee: rupees(50),
      }),
    ).toBe(rupees(4800));
  });
});

describe('coupons', () => {
  it('takes a percentage, rounded down to a whole rupee', () => {
    expect(discount(coupon(), rupees(5000))).toBe(rupees(500));
    expect(discount(coupon({ value: 15 }), rupees(999))).toBe(rupees(149));
  });
  it('stops at the maximum discount', () => {
    expect(discount(coupon({ maxDiscountPaisa: rupees(300) }), rupees(5000))).toBe(rupees(300));
  });
  it('takes a fixed amount, never more than the goods cost', () => {
    expect(discount(coupon({ type: 'FIXED', value: rupees(500) }), rupees(2000))).toBe(rupees(500));
    expect(discount(coupon({ type: 'FIXED', value: rupees(500) }), rupees(200))).toBe(rupees(200));
  });
  it('gives free delivery without a discount on goods', () => {
    expect(applyCoupon(coupon({ type: 'FREE_SHIPPING', value: 0 }), rupees(2000))).toEqual({
      ok: true,
      code: 'TEST',
      discount: 0,
      freeShipping: true,
    });
  });
  it('says how much more to add for the minimum order', () => {
    expect(discount(coupon({ minOrderPaisa: rupees(3000) }), rupees(1800))).toContain('Rs 1,200');
    expect(discount(coupon({ minOrderPaisa: rupees(3000) }), rupees(3000))).toBe(rupees(300));
  });
  it('refuses unknown, switched off, early, expired and used-up codes', () => {
    expect(discount(null, 1000)).toContain('not valid');
    expect(discount(coupon({ isActive: false }), 1000)).toContain('not valid');
    expect(discount(coupon({ startsAt: new Date('2026-12-22') }), 1000)).toContain('not valid');
    expect(discount(coupon({ endsAt: new Date('2026-12-20') }), 1000)).toContain('expired');
    expect(discount(coupon({ usageLimit: 5, usedCount: 5 }), 1000)).toContain('used up');
    expect(discount(coupon({ perCustomerLimit: 1 }), 1000, { usedByCustomer: 1 })).toContain('already used');
  });
});

const rate = (changes: Partial<RateRule> = {}): RateRule => ({
  id: 'standard',
  maxWeightGrams: 2000,
  pricePaisa: rupees(250),
  extraKgPaisa: rupees(80),
  freeAbovePaisa: rupees(10_000),
  minDays: 2,
  maxDays: 4,
  ...changes,
});

describe('shipping', () => {
  const parcel = { goodsValue: rupees(3000), weightGrams: 1500 };

  it('charges the base price up to its weight', () => {
    expect(quoteShipping([rate()], parcel)).toMatchObject({
      price: rupees(250),
      missingForFree: rupees(7000),
    });
    expect(quoteShipping([rate()], { ...parcel, weightGrams: 2000 })?.price).toBe(rupees(250));
  });
  it('adds every started kilogram above it', () => {
    expect(quoteShipping([rate()], { ...parcel, weightGrams: 2001 })?.price).toBe(rupees(330));
    expect(quoteShipping([rate()], { ...parcel, weightGrams: 4500 })?.price).toBe(rupees(490));
  });
  it('is free from the exact threshold, and with a free delivery code', () => {
    expect(quoteShipping([rate()], { ...parcel, goodsValue: rupees(10_000) })).toMatchObject({
      price: 0,
      fullPrice: rupees(250),
      missingForFree: 0,
    });
    expect(quoteShipping([rate()], { ...parcel, goodsValue: rupees(10_000) - 1 })?.price).toBe(rupees(250));
    expect(quoteShipping([rate()], { ...parcel, freeShipping: true })?.price).toBe(0);
  });
  it('picks the cheapest rate that takes the parcel', () => {
    const light = rate({ id: 'light', maxWeightGrams: 1000, pricePaisa: rupees(150), extraKgPaisa: 0 });
    expect(quoteShipping([rate(), light], { ...parcel, weightGrams: 900 })?.rateId).toBe('light');
    expect(quoteShipping([rate(), light], parcel)?.rateId).toBe('standard');
  });
  it('has no price when nothing takes the parcel', () => {
    expect(quoteShipping([], parcel)).toBeNull();
    expect(quoteShipping([rate({ extraKgPaisa: 0 })], { ...parcel, weightGrams: 3000 })).toBeNull();
  });
});

describe('cash on delivery limit', () => {
  it('allows the limit itself and refuses one paisa more', () => {
    expect(codProblem(rupees(50_000), rupees(50_000))).toBeNull();
    expect(codProblem(rupees(50_000) + 1, rupees(50_000))).toContain('Rs 50,000');
    expect(codProblem(rupees(900_000), null)).toBeNull();
  });
});

describe('stock', () => {
  it('sells what there is and says what changed', () => {
    expect(reserve(2, 5)).toEqual({ quantity: 2, issue: null });
    expect(reserve(5, 5)).toEqual({ quantity: 5, issue: null });
    expect(reserve(6, 5)).toEqual({ quantity: 5, issue: 'reduced' });
    expect(reserve(1, 0)).toEqual({ quantity: 0, issue: 'sold-out' });
  });
});
