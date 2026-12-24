import { z } from 'zod';
import { fromPakistanInput } from '@/lib/admin-format';
import { money, optionalMoney, optionalWhole, text, whole } from './admin-product';

// Coupons, shipping and payment settings: checked the same way in the browser and in the server actions.

export const optionalDate = (label: string) =>
  z.string().transform((value, context) => {
    if (!value.trim()) return null;
    const date = fromPakistanInput(value);
    if (!date) {
      context.addIssue({
        code: 'custom',
        message: `Enter the ${label} as a date and time, or leave it empty.`,
      });
      return z.NEVER;
    }
    return date;
  });

export const COUPON_CODE = /^[A-Z0-9][A-Z0-9-]{2,29}$/;

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(COUPON_CODE, 'Use 3 to 30 letters, numbers or dashes, like EID25.'),
    description: text(200),
    type: z.enum(['PERCENT', 'FIXED', 'FREE_SHIPPING']),
    /** Percent as typed for PERCENT, rupees for FIXED, ignored for free delivery. */
    value: z.string().trim().max(20),
    minOrder: optionalMoney('minimum order'),
    maxDiscount: optionalMoney('largest discount'),
    usageLimit: optionalWhole('the total uses'),
    perCustomerLimit: optionalWhole('the uses per customer'),
    startsAt: optionalDate('start'),
    endsAt: optionalDate('end'),
    isActive: z.boolean(),
    categoryIds: z.array(z.string().max(40)).max(100),
    productIds: z.array(z.string().max(40)).max(500),
  })
  .transform((value, context) => {
    let amount = 0;
    if (value.type === 'PERCENT') {
      const percent = Number(value.value);
      if (!/^\d{1,3}$/.test(value.value) || percent < 1 || percent > 100) {
        context.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Enter a whole percent from 1 to 100.',
        });
        return z.NEVER;
      }
      amount = percent;
    } else if (value.type === 'FIXED') {
      const paisa = money('discount').safeParse(value.value);
      if (!paisa.success || paisa.data <= 0) {
        context.addIssue({
          code: 'custom',
          path: ['value'],
          message: 'Enter the discount in rupees, like 500.',
        });
        return z.NEVER;
      }
      amount = paisa.data;
    }
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'The end must be after the start.' });
      return z.NEVER;
    }
    return { ...value, value: amount, maxDiscount: value.type === 'PERCENT' ? value.maxDiscount : null };
  });

export type CouponInput = z.input<typeof couponSchema>;
export type CouponData = z.output<typeof couponSchema>;

/** "2", "2.5" or "0.75" kg as grams. Empty means any weight. */
const optionalKg = z.string().transform((value, context) => {
  const clean = value.trim();
  if (!clean) return null;
  if (!/^\d{1,3}(\.\d{1,3})?$/.test(clean) || Number(clean) <= 0) {
    context.addIssue({
      code: 'custom',
      message: 'Enter the weight in kg, like 2 or 2.5, or leave it empty.',
    });
    return z.NEVER;
  }
  return Math.round(Number(clean) * 1000);
});

export const zoneSchema = z.object({
  name: text(60).min(2, 'Give the zone a name.'),
  /** One city per line or separated by commas, as staff paste them. */
  cities: z.string().max(20_000),
  isDefault: z.boolean(),
  isActive: z.boolean(),
  sortOrder: whole('the order', 999),
});

export type ZoneInput = z.input<typeof zoneSchema>;

export const splitCities = (text: string) =>
  [
    ...new Set(
      text
        .split(/[\n,]+/)
        .map((city) => city.trim().replace(/\s+/g, ' '))
        .filter(Boolean),
    ),
  ].sort((a, b) => a.localeCompare(b));

export const rateSchema = z
  .object({
    name: text(60).min(2, 'Name the rate, like "Standard courier".'),
    minOrder: optionalMoney('order value'),
    maxWeight: optionalKg,
    price: money('price'),
    extraKg: optionalMoney('price per extra kg'),
    freeAbove: optionalMoney('free delivery amount'),
    minDays: whole('the days', 60),
    maxDays: whole('the days', 60),
    isActive: z.boolean(),
  })
  .superRefine((value, context) => {
    if (value.maxDays < value.minDays)
      context.addIssue({ code: 'custom', path: ['maxDays'], message: 'Must be at least the fastest days.' });
    if (value.minDays < 1)
      context.addIssue({ code: 'custom', path: ['minDays'], message: 'At least 1 day.' });
  });

export type RateInput = z.input<typeof rateSchema>;

export const commerceSchema = z.object({
  codFee: money('COD fee'),
  maxCod: optionalMoney('cash limit'),
  pickupEnabled: z.boolean(),
  defaultItemGrams: whole('the weight', 100_000).refine((grams) => grams >= 1, 'At least 1 gram.'),
});

export type CommerceInput = z.input<typeof commerceSchema>;

const methodSettings = z.object({
  enabled: z.boolean(),
  instructions: text(600),
});

export const paymentSettingsSchema = z.object({
  COD: methodSettings,
  JAZZCASH: methodSettings,
  EASYPAISA: methodSettings,
  BANK_TRANSFER: methodSettings,
});

export type PaymentSettingsInput = z.input<typeof paymentSettingsSchema>;

export const accountSchema = z
  .object({
    method: z.enum(['JAZZCASH', 'EASYPAISA', 'BANK_TRANSFER']),
    title: text(80).min(2, 'Enter the account title exactly as the bank shows it.'),
    number: z.string().trim().max(40),
    bankName: text(80),
    isActive: z.boolean(),
  })
  .superRefine((value, context) => {
    const clean = value.number.replace(/\s+/g, '');
    if (value.method === 'BANK_TRANSFER') {
      if (!/^PK\d{2}[A-Z]{4}\d{16}$/i.test(clean))
        context.addIssue({
          code: 'custom',
          path: ['number'],
          message: 'Enter the 24-character IBAN, like PK36SCBL0000001123456702.',
        });
      if (value.bankName.length < 2)
        context.addIssue({ code: 'custom', path: ['bankName'], message: 'Enter the bank name.' });
    } else if (!/^03\d{9}$/.test(clean.replace(/^\+?92/, '0').replace(/-/g, '')))
      context.addIssue({
        code: 'custom',
        path: ['number'],
        message: 'Enter the 11-digit mobile number, like 0333 1234567.',
      });
  });

export type AccountInput = z.input<typeof accountSchema>;
