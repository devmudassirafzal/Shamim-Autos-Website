import { z } from 'zod';
import type { DeliveryMethod, PaymentMethod } from './order-status';
import type { ShippingQuote } from './pricing';

/** What the browser asks to have priced. Prices always come back from the server. */
export const quoteRequestSchema = z.object({
  lines: z.array(z.object({ variantId: z.cuid(), quantity: z.int().min(1).max(999) })).max(60),
  coupon: z.string().trim().toUpperCase().max(40).optional(),
  city: z.string().trim().max(60).optional(),
  delivery: z.enum(['COURIER', 'PICKUP']).default('COURIER'),
  payment: z.enum(['COD', 'JAZZCASH', 'EASYPAISA', 'BANK_TRANSFER']).optional(),
});
export type QuoteRequest = z.input<typeof quoteRequestSchema>;

export type QuoteLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  variantName: string | null;
  sku: string;
  image: { url: string; alt: string } | null;
  unitPrice: number;
  compareAt: number | null;
  stock: number;
  /** What the customer asked for, and what we can sell. */
  wanted: number;
  quantity: number;
  issue: 'sold-out' | 'reduced' | null;
};

export type Quote = {
  lines: QuoteLine[];
  /** Ids in the cart that are no longer sold at all. */
  missing: string[];
  subtotal: number;
  discount: number;
  coupon: { code: string; freeShipping: boolean } | null;
  couponError: string | null;
  delivery: DeliveryMethod;
  /** Null for pickup, or when we have no courier price for the parcel. */
  shipping: ShippingQuote | null;
  codFee: number;
  total: number;
  payments: {
    method: PaymentMethod;
    label: string;
    description: string;
    fee: number;
    problem: string | null;
  }[];
  pickupEnabled: boolean;
};

/** True when the cart changed under the customer and they should look at it before paying. */
export const hasIssues = (quote: Quote) =>
  quote.missing.length > 0 || quote.lines.some((line) => line.issue !== null);
