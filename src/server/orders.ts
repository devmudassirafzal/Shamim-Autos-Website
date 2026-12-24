import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { OTHER_CITY, provinceOf } from '@/config/cities';
import {
  isManualPayment,
  nextStatuses,
  orderNumber,
  type OrderStatus,
  pakistanYear,
} from '@/lib/order-status';
import { formatPaisa } from '@/lib/money';
import { hasIssues, type Quote, type quoteRequestSchema } from '@/lib/quote';
import type { CheckoutData } from '@/schemas/checkout';
import type { z } from 'zod';
import { db } from './db';
import { buildQuote } from './quote';

export type Tx = Prisma.TransactionClient;

export const isUniqueClash = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** Stops the order when something ran out between pricing it and saving it. */
class OrderConflict extends Error {}

/** Address as it is copied onto the order. */
export type OrderAddress = { line1: string; landmark: string | null; city: string; province: string | null };

export type PlaceOrderInput = {
  details: CheckoutData;
  cart: Pick<z.output<typeof quoteRequestSchema>, 'lines' | 'coupon'>;
  /** The total the customer saw. A different total is shown to them again, never charged silently. */
  expectedTotal: number;
  idempotencyKey: string;
  customerId: string | null;
};

export type PlaceOrderResult =
  | { ok: true; order: { id: string; number: string; totalPaisa: number }; isNew: boolean }
  | { ok: false; message: string; quote?: Quote };

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const { details, idempotencyKey } = input;
  const existing = await findByKey(idempotencyKey);
  if (existing) return { ok: true, order: existing, isNew: false };

  const { quote, couponId } = await buildQuote(
    { ...input.cart, city: details.city, delivery: details.delivery, payment: details.payment },
    { phone: details.phone },
  );
  const reject = (message: string): PlaceOrderResult => ({ ok: false, message, quote });

  if (!quote.lines.some((line) => line.quantity > 0))
    return reject('Your cart is empty or everything in it has sold out.');
  if (hasIssues(quote))
    return reject('Some items changed while you were shopping. Please check your cart below.');
  if (quote.couponError) return reject(quote.couponError);
  if (details.delivery === 'PICKUP' && !quote.pickupEnabled)
    return reject('Store pickup is not available right now.');
  if (details.delivery === 'COURIER' && !quote.shipping)
    return reject('We need to arrange delivery for this order by hand. Please message us on WhatsApp.');
  const payment = quote.payments.find((item) => item.method === details.payment);
  if (!payment) return reject('That payment method is not available right now. Please choose another.');
  if (payment.problem) return reject(payment.problem);
  if (quote.total !== input.expectedTotal)
    return reject(
      `The total is now ${formatPaisa(quote.total)}. Please check it and place your order again.`,
    );

  const customerId = input.customerId ?? (await guestCustomer(details));
  const customer = await db().customer.findUnique({ where: { id: customerId }, select: { isBlocked: true } });
  if (customer?.isBlocked)
    return { ok: false, message: 'We cannot take this order online. Please call or message us.' };

  try {
    const order = await db().$transaction(
      async (tx) => {
        // Always in the same sequence, so two orders with the same items wait instead of deadlocking.
        const lines = [...quote.lines].sort((a, b) => a.variantId.localeCompare(b.variantId));
        for (const line of lines) await takeStock(tx, line);
        if (couponId) await useCoupon(tx, couponId);
        // Cost is copied onto the order, so profit reports stay right when a cost price changes later.
        const costs = new Map(
          (
            await tx.productVariant.findMany({
              where: { id: { in: lines.map((line) => line.variantId) } },
              select: { id: true, costPaisa: true },
            })
          ).map((variant) => [variant.id, variant.costPaisa]),
        );

        const address: OrderAddress | null =
          details.delivery === 'COURIER'
            ? {
                line1: details.address,
                landmark: details.landmark || null,
                city: details.city === OTHER_CITY ? details.town : details.city,
                province: provinceOf(details.city),
              }
            : null;

        const created = await tx.order.create({
          data: {
            number: await nextOrderNumber(tx),
            customerId,
            contactName: details.name,
            contactPhone: details.phone,
            contactEmail: details.email || null,
            paymentMethod: details.payment,
            deliveryMethod: details.delivery,
            address: address ?? undefined,
            shippingRateId: quote.shipping?.rateId,
            minDays: quote.shipping?.minDays,
            maxDays: quote.shipping?.maxDays,
            subtotalPaisa: quote.subtotal,
            discountPaisa: quote.discount,
            shippingPaisa: quote.shipping?.price ?? 0,
            codFeePaisa: quote.codFee,
            totalPaisa: quote.total,
            couponId,
            couponCode: quote.coupon?.code,
            customerNote: details.notes || null,
            idempotencyKey,
            items: {
              create: quote.lines.map((line) => ({
                variantId: line.variantId,
                name: line.name,
                variantName: line.variantName,
                sku: line.sku,
                imageUrl: line.image?.url,
                unitPricePaisa: line.unitPrice,
                unitCostPaisa: costs.get(line.variantId) ?? null,
                quantity: line.quantity,
              })),
            },
            history: { create: { to: 'PENDING', actor: 'Customer' } },
            payments: { create: { method: details.payment, amountPaisa: quote.total } },
            stockMovements: {
              create: quote.lines.map((line) => ({
                variantId: line.variantId,
                change: -line.quantity,
                reason: 'SALE' as const,
              })),
            },
          },
          select: { id: true, number: true, totalPaisa: true },
        });

        await countSales(tx, quote.lines, 1);
        if (input.customerId)
          await tx.cartItem.deleteMany({ where: { cart: { customerId: input.customerId } } });
        await tx.notification.create({
          data: {
            type: 'order',
            title: `New order ${created.number}`,
            body: `${details.name}, ${formatPaisa(quote.total)}`,
            href: `/admin/orders/${created.id}`,
          },
        });
        return created;
      },
      { maxWait: 10_000, timeout: 20_000 },
    );
    return { ok: true, order, isNew: true };
  } catch (error) {
    if (error instanceof OrderConflict) return { ok: false, message: error.message };
    // Two taps arrived together: the other one won, so show that order.
    if (isUniqueClash(error)) {
      const winner = await findByKey(idempotencyKey);
      if (winner) return { ok: true, order: winner, isNew: false };
    }
    throw error;
  }
}

const findByKey = (idempotencyKey: string) =>
  db().order.findUnique({ where: { idempotencyKey }, select: { id: true, number: true, totalPaisa: true } });

/** One record per phone for people without an account. Orders, bookings and quotes share it. */
/** SA-2026-000123. The counter row is locked by the upsert, so two orders never share a number. */
export async function nextOrderNumber(tx: Tx): Promise<string> {
  const year = pakistanYear();
  const [counter] = await tx.$queryRaw<{ last: number }[]>`
    INSERT INTO "OrderCounter" ("year", "last") VALUES (${year}, 1)
    ON CONFLICT ("year") DO UPDATE SET "last" = "OrderCounter"."last" + 1 RETURNING "last"`;
  return orderNumber(year, counter!.last);
}

export async function guestCustomer({
  name,
  phone,
  email,
}: {
  name: string;
  phone: string;
  email?: string | null;
}): Promise<string> {
  const find = () => db().customer.findFirst({ where: { phone, userId: null }, select: { id: true } });
  const found = await find();
  if (found) return found.id;
  try {
    return (await db().customer.create({ data: { name, phone, email: email || null }, select: { id: true } }))
      .id;
  } catch (error) {
    const other = isUniqueClash(error) ? await find() : null;
    if (!other) throw error;
    return other.id;
  }
}

/** The check and the change are one statement, so the last item can only be sold once. */
async function takeStock(tx: Tx, line: { variantId: string; quantity: number; name: string }) {
  const { count } = await tx.productVariant.updateMany({
    where: { id: line.variantId, isActive: true, stock: { gte: line.quantity } },
    data: { stock: { decrement: line.quantity } },
  });
  if (!count) throw new OrderConflict(`Someone just bought the last ${line.name}. Please check your cart.`);
}

async function useCoupon(tx: Tx, couponId: string) {
  const changed = await tx.$executeRaw`
    UPDATE "Coupon" SET "usedCount" = "usedCount" + 1
    WHERE "id" = ${couponId} AND "isActive" AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")`;
  if (!changed) throw new OrderConflict('This code has just been used up. Remove it to continue.');
}

async function countSales(
  tx: Tx,
  lines: { variantId: string | null; quantity: number }[],
  direction: 1 | -1,
) {
  const ids = lines.flatMap((line) => line.variantId ?? []);
  const variants = await tx.productVariant.findMany({
    where: { id: { in: ids } },
    select: { id: true, productId: true },
  });
  const productOf = new Map(variants.map((variant) => [variant.id, variant.productId]));
  const sold = new Map<string, number>();
  for (const line of lines) {
    const productId = line.variantId && productOf.get(line.variantId);
    if (productId) sold.set(productId, (sold.get(productId) ?? 0) + line.quantity);
  }
  for (const [productId, quantity] of [...sold].sort(([a], [b]) => a.localeCompare(b)))
    await tx.$executeRaw`
      UPDATE "Product" SET "soldCount" = GREATEST("soldCount" + ${direction * quantity}, 0) WHERE "id" = ${productId}`;
}

// ─── Staff changes ───────────────────────────────────────────────────────────

export type Actor = { name: string; userId?: string };
export type ChangeResult = { ok: true } | { ok: false; message: string };

export type StatusChange = {
  to: OrderStatus;
  actor: Actor;
  note?: string;
  courier?: string;
  trackingNumber?: string;
  /** For returns: false when the goods came back damaged and cannot be sold again. */
  restock?: boolean;
};

/** Moves an order one step. Cancelling gives the stock and the coupon use back. */
export async function changeOrderStatus(orderId: string, change: StatusChange): Promise<ChangeResult> {
  const { to, actor, note } = change;
  const order = await db().order.findFirst({
    where: { id: orderId, deletedAt: null },
    include: { items: { select: { variantId: true, quantity: true } } },
  });
  if (!order) return { ok: false, message: 'That order was not found.' };
  if (!nextStatuses(order.status, order).includes(to))
    return { ok: false, message: `This order cannot go from ${order.status} to ${to}.` };
  if (to === 'SHIPPED' && !(change.courier?.trim() && change.trackingNumber?.trim()))
    return { ok: false, message: 'Enter the courier name and tracking number.' };

  return db().$transaction(async (tx) => {
    const paidOnDelivery = to === 'DELIVERED' && order.paymentStatus !== 'PAID';
    // The old status in the filter means two people clicking at once cannot both succeed.
    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status: to,
        ...(to === 'SHIPPED' && {
          courier: change.courier!.trim(),
          trackingNumber: change.trackingNumber!.trim(),
        }),
        ...(paidOnDelivery && { paymentStatus: 'PAID' }),
      },
    });
    if (!count)
      return { ok: false, message: 'Someone else has just changed this order. Reload and try again.' };

    if (paidOnDelivery)
      await tx.payment.updateMany({
        where: { orderId: order.id, status: 'UNPAID' },
        data: { status: 'PAID' },
      });
    await tx.orderStatusHistory.create({
      data: { orderId: order.id, from: order.status, to, note, actor: actor.name, userId: actor.userId },
    });

    if (to === 'CANCELLED' || (to === 'RETURNED' && change.restock !== false)) {
      const reason = to === 'CANCELLED' ? 'CANCELLATION' : 'RETURN';
      const items = order.items
        .filter((item): item is { variantId: string; quantity: number } => item.variantId !== null)
        .sort((a, b) => a.variantId.localeCompare(b.variantId));
      for (const { variantId, quantity } of items) {
        await tx.productVariant.update({
          where: { id: variantId },
          data: { stock: { increment: quantity } },
        });
        await tx.stockMovement.create({
          data: { variantId, change: quantity, reason, orderId: order.id, userId: actor.userId },
        });
      }
    }
    if (to === 'CANCELLED' || to === 'RETURNED') await countSales(tx, order.items, -1);
    if (to === 'CANCELLED' && order.couponId)
      await tx.coupon.updateMany({
        where: { id: order.couponId, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    return { ok: true };
  });
}

/** Staff found the money in the account. */
export async function verifyPayment(orderId: string, actor: Actor): Promise<ChangeResult> {
  return reviewPayment(orderId, actor, 'PAID');
}

/** The screenshot does not match any payment. The customer can send another one. */
export async function rejectPayment(orderId: string, actor: Actor, reason: string): Promise<ChangeResult> {
  return reviewPayment(orderId, actor, 'REJECTED', reason);
}

async function reviewPayment(
  orderId: string,
  actor: Actor,
  status: 'PAID' | 'REJECTED',
  reason?: string,
): Promise<ChangeResult> {
  return db().$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, deletedAt: null, status: 'PENDING' },
      include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    const payment = order?.payments[0];
    if (!order || !payment || !isManualPayment(order.paymentMethod) || order.paymentStatus === 'PAID')
      return { ok: false, message: 'This order has no payment waiting to be checked.' };

    const { count } = await tx.order.updateMany({
      where: { id: order.id, status: 'PENDING', paymentStatus: order.paymentStatus },
      data: { paymentStatus: status, ...(status === 'PAID' && { status: 'PAYMENT_VERIFIED' }) },
    });
    if (!count) return { ok: false, message: 'Someone else has just checked this payment.' };
    await tx.payment.update({
      where: { id: payment.id },
      data: { status, rejectReason: reason, reviewedAt: new Date(), reviewedById: actor.userId },
    });
    if (status === 'PAID')
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          from: 'PENDING',
          to: 'PAYMENT_VERIFIED',
          actor: actor.name,
          userId: actor.userId,
        },
      });
    return { ok: true };
  });
}

/** Saves what the customer sent. A rejected attempt is kept, and the new one gets its own row. */
export async function recordPaymentProof(
  orderId: string,
  { fileId, reference }: { fileId: string; reference: string | null },
): Promise<ChangeResult> {
  return db().$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, deletedAt: null },
      include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    const problem = order ? proofProblem(order) : 'That order was not found.';
    if (!order || problem) return { ok: false, message: problem! };

    const { count } = await tx.order.updateMany({
      where: { id: order.id, paymentStatus: order.paymentStatus },
      data: { paymentStatus: 'PROOF_SUBMITTED' },
    });
    if (!count) return { ok: false, message: 'We already have your screenshot and are checking it.' };

    const data = {
      status: 'PROOF_SUBMITTED' as const,
      proofCloudinaryId: fileId,
      reference,
      submittedAt: new Date(),
    };
    const last = order.payments[0];
    if (last?.status === 'UNPAID') await tx.payment.update({ where: { id: last.id }, data });
    else
      await tx.payment.create({
        data: { ...data, orderId: order.id, method: order.paymentMethod, amountPaisa: order.totalPaisa },
      });

    const reused = reference
      ? await tx.payment.count({ where: { reference, orderId: { not: order.id } } })
      : 0;
    await tx.notification.create({
      data: {
        type: 'payment',
        title: `Payment to check for ${order.number}`,
        body: reused
          ? `Warning: transaction ID ${reference} was already used on another order.`
          : formatPaisa(order.totalPaisa),
        href: `/admin/orders/${order.id}`,
      },
    });
    return { ok: true };
  });
}

/** Why a screenshot cannot be sent for this order, or null when it can. */
export function proofProblem(order: {
  status: OrderStatus;
  paymentMethod: CheckoutData['payment'];
  paymentStatus: string;
}) {
  if (!isManualPayment(order.paymentMethod)) return 'This order is paid in cash, so no screenshot is needed.';
  if (order.status !== 'PENDING') return 'This order no longer needs a payment screenshot.';
  if (order.paymentStatus === 'PROOF_SUBMITTED')
    return 'We already have your screenshot and are checking it.';
  if (order.paymentStatus === 'PAID') return 'This order is already paid.';
  return null;
}
