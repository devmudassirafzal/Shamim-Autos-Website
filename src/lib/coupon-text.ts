import { formatPaisa } from './money';

type CouponSummary = {
  type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
  value: number;
  maxDiscountPaisa: number | null;
  minOrderPaisa: number | null;
  categoryIds: string[];
  productIds: string[];
};

/** "10% off, up to Rs 2,000 · orders over Rs 5,000 · some items" */
export function couponSummary(coupon: CouponSummary) {
  const parts = [
    coupon.type === 'PERCENT'
      ? `${coupon.value}% off${coupon.maxDiscountPaisa ? `, up to ${formatPaisa(coupon.maxDiscountPaisa)}` : ''}`
      : coupon.type === 'FIXED'
        ? `${formatPaisa(coupon.value)} off`
        : 'Free delivery',
  ];
  if (coupon.minOrderPaisa) parts.push(`orders from ${formatPaisa(coupon.minOrderPaisa)}`);
  if (coupon.categoryIds.length || coupon.productIds.length) parts.push('chosen items only');
  return parts.join(' · ');
}

export type CouponState = 'on' | 'off' | 'scheduled' | 'ended' | 'used-up';

export function couponState(
  coupon: {
    isActive: boolean;
    startsAt: Date | null;
    endsAt: Date | null;
    usageLimit: number | null;
    usedCount: number;
  },
  now = new Date(),
): CouponState {
  if (!coupon.isActive) return 'off';
  if (coupon.endsAt && coupon.endsAt <= now) return 'ended';
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) return 'used-up';
  if (coupon.startsAt && coupon.startsAt > now) return 'scheduled';
  return 'on';
}

export const COUPON_STATE_LABEL: Record<CouponState, string> = {
  on: 'Running',
  off: 'Off',
  scheduled: 'Scheduled',
  ended: 'Ended',
  'used-up': 'Used up',
};
