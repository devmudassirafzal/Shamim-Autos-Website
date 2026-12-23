import 'server-only';
import { applyCoupon, orderTotal, quoteShipping, reserve } from '@/lib/pricing';
import type { Quote, QuoteLine, quoteRequestSchema } from '@/lib/quote';
import type { z } from 'zod';
import { db } from './db';
import { paymentProviders } from './payments';
import { getSetting } from './settings';

export async function ratesForCity(city: string | undefined) {
  const zones = await db().shippingZone.findMany({
    where: { isActive: true },
    select: { cities: true, isDefault: true, rates: { where: { isActive: true } } },
  });
  const wanted = city?.toLowerCase();
  const zone =
    zones.find((item) => item.cities.some((name) => name.toLowerCase() === wanted)) ??
    zones.find((item) => item.isDefault);
  return zone?.rates ?? [];
}

type QuoteOptions = {
  /** Lets "one use per customer" coupons be checked once the phone number is known. */
  phone?: string;
};

/** Prices a cart. The cart, the checkout and the final order all use this. */
export async function buildQuote(
  input: z.output<typeof quoteRequestSchema>,
  { phone }: QuoteOptions = {},
): Promise<{ quote: Quote; couponId: string | null }> {
  const wanted = new Map<string, number>();
  for (const line of input.lines)
    wanted.set(line.variantId, (wanted.get(line.variantId) ?? 0) + line.quantity);

  const [variants, commerce, rates, coupon, accounts] = await Promise.all([
    db().productVariant.findMany({
      where: {
        id: { in: [...wanted.keys()] },
        isActive: true,
        product: { status: 'ACTIVE', deletedAt: null },
      },
      select: {
        id: true,
        name: true,
        sku: true,
        pricePaisa: true,
        compareAtPaisa: true,
        stock: true,
        weightGrams: true,
        images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true, alt: true } },
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true, alt: true } },
          },
        },
      },
    }),
    getSetting('commerce'),
    input.delivery === 'COURIER' ? ratesForCity(input.city) : [],
    input.coupon ? db().coupon.findUnique({ where: { code: input.coupon } }) : null,
    db().paymentAccount.findMany({ where: { isActive: true } }),
  ]);

  const byId = new Map(variants.map((variant) => [variant.id, variant]));
  const lines: QuoteLine[] = [];
  const missing: string[] = [];
  let subtotal = 0;
  let weightGrams = 0;

  for (const [variantId, quantityWanted] of wanted) {
    const variant = byId.get(variantId);
    if (!variant) {
      missing.push(variantId);
      continue;
    }
    const { quantity, issue } = reserve(quantityWanted, variant.stock);
    subtotal += variant.pricePaisa * quantity;
    weightGrams += (variant.weightGrams ?? commerce.defaultItemGrams) * quantity;
    lines.push({
      variantId,
      productId: variant.product.id,
      slug: variant.product.slug,
      name: variant.product.name,
      variantName: variant.name === 'Standard' ? null : variant.name,
      sku: variant.sku,
      image: variant.images[0] ?? variant.product.images[0] ?? null,
      unitPrice: variant.pricePaisa,
      compareAt: variant.compareAtPaisa,
      stock: variant.stock,
      wanted: quantityWanted,
      quantity,
      issue,
    });
  }

  const usedByCustomer =
    coupon?.perCustomerLimit != null && phone
      ? await db().order.count({
          where: { couponId: coupon.id, contactPhone: phone, status: { not: 'CANCELLED' }, deletedAt: null },
        })
      : 0;
  const applied = input.coupon ? applyCoupon(coupon, subtotal, { usedByCustomer }) : null;
  const discount = applied?.ok ? applied.discount : 0;

  const shipping =
    input.delivery === 'COURIER' && subtotal > 0
      ? quoteShipping(rates, {
          goodsValue: subtotal - discount,
          weightGrams,
          freeShipping: applied?.ok && applied.freeShipping,
        })
      : null;

  const beforeFee = orderTotal({ subtotal, discount, shipping: shipping?.price ?? 0, codFee: 0 });
  const context = { amount: beforeFee, delivery: input.delivery, settings: commerce, accounts };
  const payments = paymentProviders
    .filter((provider) => provider.isOffered(context))
    .map((provider) => ({
      method: provider.method,
      label: provider.label,
      description: provider.description(context),
      fee: provider.fee(context),
      problem: provider.problem(context),
    }));
  const codFee = payments.find((item) => item.method === input.payment)?.fee ?? 0;

  const quote: Quote = {
    lines,
    missing,
    subtotal,
    discount,
    coupon: applied?.ok ? { code: applied.code, freeShipping: applied.freeShipping } : null,
    couponError: applied && !applied.ok ? applied.message : null,
    delivery: input.delivery,
    shipping,
    codFee,
    total: beforeFee + codFee,
    payments,
    pickupEnabled: commerce.pickupEnabled,
  };
  return { quote, couponId: applied?.ok ? coupon!.id : null };
}
