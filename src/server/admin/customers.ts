import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { normalizeMobile } from '@/lib/phone';
import { db } from '../db';
import { logActivity } from './activity';
import { PAGE_SIZE, pageOf } from './lists';
import type { StaffActor } from './orders';

/** Tags offered first. Staff can type any other. */
export const SUGGESTED_TAGS = ['Workshop', 'VIP', 'Wholesale', 'Mechanic', 'Fleet', 'Do not call'];

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value.trim() : undefined);

export const CUSTOMER_SORTS = {
  newest: 'Newest',
  spent: 'Spent most',
  orders: 'Most orders',
  name: 'Name',
} as const;
type Sort = keyof typeof CUSTOMER_SORTS;

/** Money a customer has spent: every order that was not cancelled, less what was refunded. */
const SPENT = Prisma.sql`COALESCE(SUM(o."totalPaisa" - o."refundedPaisa") FILTER (WHERE o."status" <> 'CANCELLED'), 0)::int`;

function whereOf(params: Params): Prisma.CustomerWhereInput {
  const q = one(params.q);
  const tag = one(params.tag);
  const phone = q ? normalizeMobile(q) : null;
  return {
    ...(tag ? { tags: { has: tag } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
            ...(phone ? [{ phone }] : [{ phone: { contains: q.replace(/\D/g, '') || q } }]),
          ],
        }
      : {}),
  };
}

/** Spent, order count and last order for a set of customers. */
async function totals(ids: string[]) {
  if (!ids.length) return new Map<string, { spent: number; orders: number; lastOrder: Date | null }>();
  const rows = await db().$queryRaw<{ id: string; spent: number; orders: number; last: Date | null }[]>`
    SELECT o."customerId" AS id, ${SPENT} AS spent, COUNT(*)::int AS orders, MAX(o."createdAt") AS last
    FROM "Order" o
    WHERE o."customerId" IN (${Prisma.join(ids)}) AND o."deletedAt" IS NULL
    GROUP BY o."customerId"`;
  return new Map(rows.map((row) => [row.id, { spent: row.spent, orders: row.orders, lastOrder: row.last }]));
}

export async function listCustomers(params: Params) {
  const where = whereOf(params);
  const sort: Sort =
    (Object.keys(CUSTOMER_SORTS) as Sort[]).find((key) => key === one(params.sort)) ?? 'newest';
  const page = pageOf(params);
  const total = await db().customer.count({ where });

  let ids: string[];
  if (sort === 'spent' || sort === 'orders') {
    // Sorting by money needs the order sums first; the filtered ids come from Prisma so the filters stay in one place.
    const matching = await db().customer.findMany({ where, select: { id: true } });
    const all = await totals(matching.map(({ id }) => id));
    ids = matching
      .map(({ id }) => ({
        id,
        value: sort === 'spent' ? (all.get(id)?.spent ?? 0) : (all.get(id)?.orders ?? 0),
      }))
      .sort((a, b) => b.value - a.value || a.id.localeCompare(b.id))
      .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
      .map(({ id }) => id);
  } else {
    const found = await db().customer.findMany({
      where,
      orderBy: sort === 'name' ? { name: 'asc' } : { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true },
    });
    ids = found.map(({ id }) => id);
  }

  const [customers, sums, tags] = await Promise.all([
    db().customer.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        tags: true,
        isBlocked: true,
        createdAt: true,
        userId: true,
        _count: { select: { bookings: true } },
      },
    }),
    totals(ids),
    allTags(),
  ]);
  const byId = new Map(customers.map((customer) => [customer.id, customer]));
  const rows = ids
    .map((id) => byId.get(id))
    .filter((customer) => customer !== undefined)
    .map((customer) => ({
      ...customer,
      ...(sums.get(customer.id) ?? { spent: 0, orders: 0, lastOrder: null }),
    }));
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), tags, sort };
}

/** Every tag in use, most used first. */
export async function allTags(): Promise<string[]> {
  const rows = await db().$queryRaw<{ tag: string }[]>`
    SELECT tag FROM "Customer", unnest(tags) AS tag GROUP BY tag ORDER BY COUNT(*) DESC, tag LIMIT 50`;
  return rows.map(({ tag }) => tag);
}

export async function getCustomer(id: string) {
  const customer = await db().customer.findUnique({
    where: { id },
    include: {
      user: { select: { email: true, phone: true, createdAt: true } },
      addresses: { orderBy: { isDefault: 'desc' } },
      garage: {
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
        include: {
          model: { include: { make: { select: { name: true } } } },
          variant: { select: { name: true } },
        },
      },
      orders: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          number: true,
          status: true,
          totalPaisa: true,
          refundedPaisa: true,
          paymentMethod: true,
          createdAt: true,
          _count: { select: { items: true } },
        },
      },
      bookings: {
        orderBy: { startsAt: 'desc' },
        take: 50,
        select: {
          id: true,
          reference: true,
          status: true,
          startsAt: true,
          service: { select: { name: true } },
        },
      },
      quoteRequests: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        select: { id: true, reference: true, status: true, createdAt: true, quotedPaisa: true },
      },
    },
  });
  if (!customer) return null;
  const sums = (await totals([id])).get(id) ?? { spent: 0, orders: 0, lastOrder: null };
  return { ...customer, spent: sums.spent, lastOrder: sums.lastOrder, orderCount: sums.orders };
}

export const cleanTags = (tags: string[]) =>
  [...new Set(tags.map((tag) => tag.trim().replace(/\s+/g, ' ')).filter(Boolean))].slice(0, 12);

export async function saveCustomerDetails(
  id: string,
  data: { tags: string[]; notes: string; isBlocked: boolean },
  actor: StaffActor,
) {
  const before = await db().customer.findUnique({
    where: { id },
    select: { tags: true, notes: true, isBlocked: true, name: true },
  });
  if (!before) return false;
  const after = { tags: cleanTags(data.tags), notes: data.notes || null, isBlocked: data.isBlocked };
  await db().$transaction(async (tx) => {
    await tx.customer.update({ where: { id }, data: after });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'customer',
        entityId: id,
        before: { tags: before.tags, notes: before.notes, isBlocked: before.isBlocked },
        after,
        details: { name: before.name },
      },
      tx,
    );
  });
  return true;
}

/** Every customer that matches the list filters, for the CSV. */
export async function exportCustomers(params: Params) {
  const customers = await db().customer.findMany({
    where: whereOf(params),
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      tags: true,
      isBlocked: true,
      userId: true,
      createdAt: true,
      addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }], select: { city: true }, take: 1 },
      // Guests have no saved address, so their latest delivery city is used instead.
      orders: {
        where: { deletedAt: null, deliveryMethod: 'COURIER' },
        orderBy: { createdAt: 'desc' },
        select: { address: true },
        take: 1,
      },
      _count: { select: { bookings: true } },
    },
  });
  const sums = await totals(customers.map(({ id }) => id));
  return customers.map(({ orders, addresses, ...customer }) => {
    const ordered = orders[0]?.address as { city?: unknown } | null | undefined;
    const city = addresses[0]?.city ?? (typeof ordered?.city === 'string' ? ordered.city : '');
    return { ...customer, city, ...(sums.get(customer.id) ?? { spent: 0, orders: 0, lastOrder: null }) };
  });
}
