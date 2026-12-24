import 'server-only';
import type { OrderStatus, PaymentMethod, Prisma } from '@/generated/prisma/client';
import { isRange, rangeStart } from '@/lib/admin-ranges';
import { STAGES } from '@/lib/order-stages';
import { PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { normalizeMobile } from '@/lib/phone';
import { addDays, DAY_PATTERN, startOfDay } from '@/lib/slots';
import { db } from '../db';
import type { ChangeResult } from '../orders';

/** A signed-in staff member, who always has a user id. */
export type StaffActor = { name: string; userId: string };
import { logActivity } from './activity';
import { PAGE_SIZE, pageOf } from './lists';

// Orders as staff see them: every filter comes from the address, so a view can be shared or bookmarked.

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

export const ORDER_STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[];
export const PAYMENT_METHODS = Object.keys(PAYMENT_LABEL) as PaymentMethod[];

const isStatus = (value: string | undefined): value is OrderStatus =>
  ORDER_STATUSES.includes(value as OrderStatus);
const isMethod = (value: string | undefined): value is PaymentMethod =>
  PAYMENT_METHODS.includes(value as PaymentMethod);

/** Created-at window: a day, a named range, or from/to dates (both inclusive). */
function createdWindow(params: Params): Prisma.DateTimeFilter | undefined {
  const day = one(params.day);
  if (day && DAY_PATTERN.test(day)) return { gte: startOfDay(day), lt: startOfDay(addDays(day, 1)) };
  const range = one(params.range);
  if (isRange(range)) return { gte: rangeStart(range) };
  const from = one(params.from);
  const to = one(params.to);
  const window: Prisma.DateTimeFilter = {};
  if (from && DAY_PATTERN.test(from)) window.gte = startOfDay(from);
  if (to && DAY_PATTERN.test(to)) window.lt = startOfDay(addDays(to, 1));
  return Object.keys(window).length ? window : undefined;
}

/** Everything but the status, so the tabs can count each status under the same filters. */
function baseWhere(params: Params): Prisma.OrderWhereInput {
  const q = one(params.q);
  const phone = q ? normalizeMobile(q) : null;
  const method = one(params.method);
  const city = one(params.city);
  return {
    deletedAt: null,
    createdAt: createdWindow(params),
    paymentMethod: isMethod(method) ? method : undefined,
    ...(one(params.payment) === 'check' && { paymentStatus: 'PROOF_SUBMITTED' }),
    ...(city && { address: { path: ['city'], string_contains: city, mode: 'insensitive' } }),
    OR: q
      ? [
          { number: { contains: q, mode: 'insensitive' } },
          { contactName: { contains: q, mode: 'insensitive' } },
          { contactEmail: { contains: q, mode: 'insensitive' } },
          ...(phone ? [{ contactPhone: phone }] : []),
          ...(/^\d{4,}$/.test(q) ? [{ contactPhone: { contains: q } }] : []),
        ]
      : undefined,
  };
}

export async function listAdminOrders(params: Params) {
  const status = one(params.status);
  const stage = STAGES.find((item) => item.key === one(params.stage));
  const base = baseWhere(params);
  const where: Prisma.OrderWhereInput = {
    ...base,
    status: isStatus(status) ? status : stage ? { in: [...stage.statuses] } : undefined,
  };
  const page = pageOf(params);
  const [rows, total, counts, cities] = await Promise.all([
    db().order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        number: true,
        contactName: true,
        contactPhone: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        deliveryMethod: true,
        address: true,
        totalPaisa: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
    db().order.count({ where }),
    db().order.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
    db().$queryRaw<{ city: string }[]>`
      SELECT DISTINCT "address"->>'city' AS city FROM "Order"
      WHERE "deletedAt" IS NULL AND "address"->>'city' IS NOT NULL ORDER BY 1 LIMIT 200`,
  ]);
  const byStatus = Object.fromEntries(counts.map((row) => [row.status, row._count._all])) as Partial<
    Record<OrderStatus, number>
  >;
  return {
    rows: rows.map((row) => ({ ...row, city: (row.address as { city?: string } | null)?.city ?? null })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    counts: byStatus,
    all: Object.values(byStatus).reduce((sum, value) => sum + (value ?? 0), 0),
    cities: cities.map((row) => row.city),
  };
}

export type AdminOrderRow = Awaited<ReturnType<typeof listAdminOrders>>['rows'][number];

export async function getAdminOrder(id: string) {
  return db().order.findFirst({
    where: { id, deletedAt: null },
    include: {
      items: {
        include: { variant: { select: { stock: true, product: { select: { id: true, slug: true } } } } },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
        include: { reviewedBy: { select: { name: true } } },
      },
      history: { orderBy: { createdAt: 'asc' } },
      notes: { orderBy: { createdAt: 'desc' } },
      customer: { select: { id: true, tags: true, _count: { select: { orders: true } } } },
      shippingRate: { select: { name: true, zone: { select: { name: true } } } },
    },
  });
}

export type AdminOrder = NonNullable<Awaited<ReturnType<typeof getAdminOrder>>>;

export async function addOrderNote(orderId: string, body: string, actor: StaffActor): Promise<ChangeResult> {
  const order = await db().order.findFirst({
    where: { id: orderId, deletedAt: null },
    select: { id: true, number: true },
  });
  if (!order) return { ok: false, message: 'That order was not found.' };
  await db().$transaction(async (tx) => {
    await tx.orderNote.create({
      data: { orderId, body, author: actor.name, userId: actor.userId },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'note',
        entity: 'order',
        entityId: orderId,
        details: { name: order.number },
      },
      tx,
    );
  });
  return { ok: true };
}

/** Courier and tracking number can be corrected after the order has shipped. */
export async function updateTracking(
  orderId: string,
  data: { courier: string; trackingNumber: string },
  actor: StaffActor,
): Promise<ChangeResult> {
  const order = await db().order.findFirst({
    where: { id: orderId, deletedAt: null },
    select: { id: true, number: true, status: true, courier: true, trackingNumber: true },
  });
  if (!order) return { ok: false, message: 'That order was not found.' };
  if (order.status !== 'SHIPPED' && order.status !== 'DELIVERED')
    return { ok: false, message: 'Add the courier when you mark the order as shipped.' };
  await db().$transaction(async (tx) => {
    await tx.order.update({ where: { id: orderId }, data });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'order',
        entityId: orderId,
        before: { courier: order.courier, trackingNumber: order.trackingNumber },
        after: data,
        details: { name: order.number },
      },
      tx,
    );
  });
  return { ok: true };
}

/** What could still be refunded: what was paid, less what was already given back. */
export const refundable = (order: {
  status: OrderStatus;
  paymentStatus: string;
  totalPaisa: number;
  refundedPaisa: number;
}) =>
  (order.status === 'CANCELLED' || order.status === 'RETURNED') &&
  (order.paymentStatus === 'PAID' || order.paymentStatus === 'REFUNDED')
    ? Math.max(order.totalPaisa - order.refundedPaisa, 0)
    : 0;

/**
 * Records money sent back to the customer. The money itself is sent outside the site (bank, wallet,
 * cash), so this only keeps the record straight. Stock was already given back by the cancel or return.
 */
export async function refundOrder(
  orderId: string,
  { amountPaisa, note }: { amountPaisa: number; note: string | null },
  actor: StaffActor,
): Promise<ChangeResult> {
  return db().$transaction(async (tx) => {
    const order = await tx.order.findFirst({ where: { id: orderId, deletedAt: null } });
    if (!order) return { ok: false, message: 'That order was not found.' };
    const left = refundable(order);
    if (!left)
      return { ok: false, message: 'Only paid orders that were cancelled or returned can be refunded.' };
    if (amountPaisa > left) return { ok: false, message: 'That is more than is left to refund.' };

    const total = order.refundedPaisa + amountPaisa;
    const { count } = await tx.order.updateMany({
      where: { id: orderId, refundedPaisa: order.refundedPaisa },
      data: {
        refundedPaisa: total,
        refundedAt: new Date(),
        refundNote: note,
        paymentStatus: 'REFUNDED',
      },
    });
    if (!count)
      return { ok: false, message: 'Someone else has just changed this order. Reload and try again.' };
    await tx.payment.updateMany({ where: { orderId, status: 'PAID' }, data: { status: 'REFUNDED' } });
    await tx.orderNote.create({
      data: {
        orderId,
        author: actor.name,
        userId: actor.userId,
        body: `Refunded ${(amountPaisa / 100).toLocaleString('en-PK')} rupees.${note ? ` ${note}` : ''}`,
      },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'refund',
        entity: 'order',
        entityId: orderId,
        before: { refundedPaisa: order.refundedPaisa },
        after: { refundedPaisa: total },
        details: { name: order.number },
      },
      tx,
    );
    return { ok: true };
  });
}
