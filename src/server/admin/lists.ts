import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { isRange, rangeStart } from '@/lib/admin-ranges';
import { normalizeMobile } from '@/lib/phone';
import { STAGES } from '@/lib/order-stages';
import { addDays, startOfDay } from '@/lib/slots';
import { db } from '../db';

// The filtered lists the dashboard links to. Filters come from the address, so any view can be shared.

export const PAGE_SIZE = 25;

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
export const pageOf = (params: Params) => Math.max(1, Number(one(params.page)) || 1);

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Created-at window from `range` or `day`. */
function window(params: Params): Prisma.DateTimeFilter | undefined {
  const day = one(params.day);
  if (day && DAY.test(day)) return { gte: startOfDay(day), lt: startOfDay(addDays(day, 1)) };
  const range = one(params.range);
  return isRange(range) ? { gte: rangeStart(range) } : undefined;
}

export async function listOrders(params: Params) {
  const q = one(params.q);
  const stage = STAGES.find((item) => item.key === one(params.stage));
  const phone = q ? normalizeMobile(q) : null;
  const where: Prisma.OrderWhereInput = {
    deletedAt: null,
    createdAt: window(params),
    status: stage ? { in: [...stage.statuses] } : undefined,
    OR: q
      ? [
          { number: { contains: q, mode: 'insensitive' } },
          { contactName: { contains: q, mode: 'insensitive' } },
          ...(phone ? [{ contactPhone: phone }] : []),
        ]
      : undefined,
  };
  const page = pageOf(params);
  const [rows, total] = await Promise.all([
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
        totalPaisa: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
    db().order.count({ where }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function listPaymentsToCheck() {
  return db().order.findMany({
    where: { deletedAt: null, paymentStatus: 'PROOF_SUBMITTED' },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      number: true,
      contactName: true,
      contactPhone: true,
      paymentMethod: true,
      totalPaisa: true,
      createdAt: true,
      payments: {
        where: { status: 'PROOF_SUBMITTED' },
        orderBy: { submittedAt: 'desc' },
        take: 1,
        select: { id: true, reference: true, submittedAt: true, amountPaisa: true, proofCloudinaryId: true },
      },
    },
  });
}

/** Transaction IDs used on more than one order: a sign that one screenshot is being sent twice. */
export async function reusedReferences(references: string[]) {
  if (!references.length) return new Set<string>();
  const rows = await db().payment.groupBy({
    by: ['reference'],
    where: { reference: { in: references } },
    _count: { _all: true },
  });
  return new Set(rows.filter((row) => row._count._all > 1).map((row) => row.reference!));
}

export async function listBookings(params: Params) {
  const q = one(params.q);
  const range = one(params.range);
  const day = one(params.day);
  const phone = q ? normalizeMobile(q) : null;
  const today = new Date();
  let startsAt: Prisma.DateTimeFilter | undefined;
  if (day && DAY.test(day)) startsAt = { gte: startOfDay(day), lt: startOfDay(addDays(day, 1)) };
  else if (range === 'today') {
    const start = rangeStart('today', today);
    startsAt = { gte: start, lt: new Date(start.getTime() + 86_400_000) };
  } else if (range === 'past') startsAt = { lt: today };
  else if (!q) startsAt = { gte: rangeStart('today', today) };

  const where: Prisma.BookingWhereInput = {
    startsAt,
    OR: q
      ? [
          { reference: { contains: q, mode: 'insensitive' } },
          { contactName: { contains: q, mode: 'insensitive' } },
          ...(phone ? [{ contactPhone: phone }] : []),
        ]
      : undefined,
  };
  const page = pageOf(params);
  const [rows, total] = await Promise.all([
    db().booking.findMany({
      where,
      orderBy: { startsAt: range === 'past' ? 'desc' : 'asc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        reference: true,
        contactName: true,
        contactPhone: true,
        vehicle: true,
        status: true,
        startsAt: true,
        service: { select: { name: true } },
        package: { select: { name: true } },
      },
    }),
    db().booking.count({ where }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Rebuilds a list address with one filter changed, dropping the page number. */
export function hrefWith(base: string, params: Params, change: Record<string, string | undefined>) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const text = one(value);
    if (text && key !== 'page') next.set(key, text);
  }
  for (const [key, value] of Object.entries(change)) {
    if (value === undefined) next.delete(key);
    else next.set(key, value);
  }
  const query = next.toString();
  return query ? `${base}?${query}` : base;
}
