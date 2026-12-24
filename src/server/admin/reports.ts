import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import type { Group } from '@/lib/report-range';
import { addDays, startOfDay } from '@/lib/slots';
import { db } from '../db';

// Sales reports. A sale is an order that is not cancelled, returned or deleted, counted on the day it was
// placed in Pakistan time (UTC+5). Category and product figures use item prices before discount and delivery.

const SOLD = Prisma.sql`o."deletedAt" IS NULL AND o."status"::text NOT IN ('CANCELLED', 'RETURNED')`;
const LOCAL = Prisma.sql`(o."createdAt" + interval '5 hours')`;

const span = (from: string, to: string) => ({ start: startOfDay(from), end: startOfDay(addDays(to, 1)) });

const toNumber = (value: bigint | number | null) => Number(value ?? 0);

export type Period = { period: string; orders: number; sales: number };

async function byPeriod(from: string, to: string, group: Group): Promise<Period[]> {
  const { start, end } = span(from, to);
  const unit = Prisma.raw(`'${group}'`);
  const rows = await db().$queryRaw<{ period: string; orders: number; sales: bigint }[]>`
    SELECT to_char(date_trunc(${unit}, ${LOCAL}), 'YYYY-MM-DD') AS period,
           count(*)::int AS orders, coalesce(sum(o."totalPaisa"), 0)::bigint AS sales
    FROM "Order" o
    WHERE ${SOLD} AND o."createdAt" >= ${start} AND o."createdAt" < ${end}
    GROUP BY 1 ORDER BY 1`;
  const found = new Map(rows.map((row) => [row.period, row]));
  // Every period in the range, so gaps show as zero instead of disappearing.
  const periods: string[] = [];
  let cursor = from;
  if (group === 'week') {
    const weekday = (new Date(`${from}T00:00:00Z`).getUTCDay() + 6) % 7;
    cursor = addDays(from, -weekday);
  }
  if (group === 'month') cursor = `${from.slice(0, 7)}-01`;
  while (cursor <= to) {
    periods.push(cursor);
    if (group === 'day') cursor = addDays(cursor, 1);
    else if (group === 'week') cursor = addDays(cursor, 7);
    else {
      const [year, month] = cursor.split('-').map(Number) as [number, number];
      cursor = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    }
  }
  return periods.map((period) => ({
    period,
    orders: found.get(period)?.orders ?? 0,
    sales: toNumber(found.get(period)?.sales ?? 0),
  }));
}

async function summary(from: string, to: string) {
  const { start, end } = span(from, to);
  const [orders] = await db().$queryRaw<
    { orders: number; sales: bigint; discount: bigint; shipping: bigint }[]
  >`
    SELECT count(*)::int AS orders, coalesce(sum(o."totalPaisa"), 0)::bigint AS sales,
           coalesce(sum(o."discountPaisa"), 0)::bigint AS discount,
           coalesce(sum(o."shippingPaisa"), 0)::bigint AS shipping
    FROM "Order" o WHERE ${SOLD} AND o."createdAt" >= ${start} AND o."createdAt" < ${end}`;
  // Profit counts only lines with a cost price: their price minus cost. The share tells how complete it is.
  const [items] = await db().$queryRaw<{ units: bigint; revenue: bigint; costed: bigint; profit: bigint }[]>`
    SELECT coalesce(sum(i.quantity), 0)::bigint AS units,
           coalesce(sum(i.quantity * i."unitPricePaisa"), 0)::bigint AS revenue,
           coalesce(sum(i.quantity * i."unitPricePaisa") FILTER (WHERE c.cost IS NOT NULL), 0)::bigint AS costed,
           coalesce(sum(i.quantity * (i."unitPricePaisa" - c.cost)) FILTER (WHERE c.cost IS NOT NULL), 0)::bigint AS profit
    FROM "OrderItem" i
    JOIN "Order" o ON o.id = i."orderId"
    LEFT JOIN "ProductVariant" v ON v.id = i."variantId"
    CROSS JOIN LATERAL (SELECT coalesce(i."unitCostPaisa", v."costPaisa") AS cost) c
    WHERE ${SOLD} AND o."createdAt" >= ${start} AND o."createdAt" < ${end}`;
  const count = orders?.orders ?? 0;
  const sales = toNumber(orders?.sales ?? 0);
  const revenue = toNumber(items?.revenue ?? 0);
  const costed = toNumber(items?.costed ?? 0);
  return {
    orders: count,
    sales,
    average: count ? Math.round(sales / count) : 0,
    discount: toNumber(orders?.discount ?? 0),
    shipping: toNumber(orders?.shipping ?? 0),
    units: toNumber(items?.units ?? 0),
    itemSales: revenue,
    profit: toNumber(items?.profit ?? 0),
    /** Share of item sales that had a cost price, 0 to 1. */
    costedShare: revenue ? costed / revenue : 0,
  };
}

export type CategoryRow = { name: string; units: number; sales: number; profit: number | null };

async function byCategory(from: string, to: string): Promise<CategoryRow[]> {
  const { start, end } = span(from, to);
  // Grouped by the second level of the tree (Engine Parts, Lighting…), under Spare Parts and Decoration.
  const rows = await db().$queryRaw<
    { name: string | null; units: bigint; sales: bigint; profit: bigint | null }[]
  >`
    SELECT top.name, sum(i.quantity)::bigint AS units,
           sum(i.quantity * i."unitPricePaisa")::bigint AS sales,
           sum(i.quantity * (i."unitPricePaisa" - coalesce(i."unitCostPaisa", v."costPaisa")))::bigint AS profit
    FROM "OrderItem" i
    JOIN "Order" o ON o.id = i."orderId"
    LEFT JOIN "ProductVariant" v ON v.id = i."variantId"
    LEFT JOIN "Product" p ON p.id = v."productId"
    LEFT JOIN "Category" c ON c.id = p."categoryId"
    LEFT JOIN "Category" top ON top.path = array_to_string((string_to_array(c.path, '/'))[1:2], '/')
    WHERE ${SOLD} AND o."createdAt" >= ${start} AND o."createdAt" < ${end}
    GROUP BY 1 ORDER BY 3 DESC`;
  return rows.map((row) => ({
    name: row.name ?? 'Custom or removed items',
    units: toNumber(row.units),
    sales: toNumber(row.sales),
    profit: row.profit === null ? null : toNumber(row.profit),
  }));
}

export type PaymentRow = { method: string; orders: number; sales: number };

async function byPayment(from: string, to: string): Promise<PaymentRow[]> {
  const { start, end } = span(from, to);
  const rows = await db().$queryRaw<{ method: string; orders: number; sales: bigint }[]>`
    SELECT o."paymentMethod"::text AS method, count(*)::int AS orders, sum(o."totalPaisa")::bigint AS sales
    FROM "Order" o WHERE ${SOLD} AND o."createdAt" >= ${start} AND o."createdAt" < ${end}
    GROUP BY 1 ORDER BY 3 DESC`;
  return rows.map((row) => ({ method: row.method, orders: row.orders, sales: toNumber(row.sales) }));
}

export type ProductRow = { name: string; sku: string; units: number; sales: number; profit: number | null };

async function topProducts(from: string, to: string, limit = 20): Promise<ProductRow[]> {
  const { start, end } = span(from, to);
  const rows = await db().$queryRaw<
    { name: string; sku: string; units: bigint; sales: bigint; profit: bigint | null }[]
  >`
    SELECT i.name, i.sku, sum(i.quantity)::bigint AS units,
           sum(i.quantity * i."unitPricePaisa")::bigint AS sales,
           sum(i.quantity * (i."unitPricePaisa" - coalesce(i."unitCostPaisa", v."costPaisa")))::bigint AS profit
    FROM "OrderItem" i
    JOIN "Order" o ON o.id = i."orderId"
    LEFT JOIN "ProductVariant" v ON v.id = i."variantId"
    WHERE ${SOLD} AND o."createdAt" >= ${start} AND o."createdAt" < ${end}
    GROUP BY i.sku, i.name ORDER BY 4 DESC, 3 DESC LIMIT ${limit}`;
  return rows.map((row) => ({
    name: row.name,
    sku: row.sku,
    units: toNumber(row.units),
    sales: toNumber(row.sales),
    profit: row.profit === null ? null : toNumber(row.profit),
  }));
}

export type ServiceRow = {
  service: string;
  bookings: number;
  completed: number;
  noShows: number;
  cancelled: number;
};

async function bookingsByService(from: string, to: string): Promise<ServiceRow[]> {
  const { start, end } = span(from, to);
  const rows = await db().$queryRaw<ServiceRow[]>`
    SELECT s.name AS service,
           count(*) FILTER (WHERE b.status::text NOT IN ('CANCELLED'))::int AS bookings,
           count(*) FILTER (WHERE b.status::text = 'COMPLETED')::int AS completed,
           count(*) FILTER (WHERE b.status::text = 'NO_SHOW')::int AS "noShows",
           count(*) FILTER (WHERE b.status::text = 'CANCELLED')::int AS cancelled
    FROM "Booking" b JOIN "Service" s ON s.id = b."serviceId"
    WHERE b."startsAt" >= ${start} AND b."startsAt" < ${end}
    GROUP BY 1 ORDER BY 2 DESC`;
  return rows;
}

export async function reportData(from: string, to: string, group: Group) {
  const [periods, totals, categories, payments, products, services] = await Promise.all([
    byPeriod(from, to, group),
    summary(from, to),
    byCategory(from, to),
    byPayment(from, to),
    topProducts(from, to),
    bookingsByService(from, to),
  ]);
  return { periods, totals, categories, payments, products, services };
}

export const reportParts = { byPeriod, byCategory, byPayment, topProducts, bookingsByService };
