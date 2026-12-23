import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { StockReason } from '@/generated/prisma/enums';
import { db } from '../db';
import { logActivity } from './activity';
import { PAGE_SIZE } from './lists';

export const STOCK_REASONS = {
  PURCHASE: 'New stock arrived',
  RETURN: 'Returned by a customer',
  DAMAGE: 'Damaged or lost',
  ADJUSTMENT: 'Counted again',
} as const satisfies Partial<Record<StockReason, string>>;
export type ManualReason = keyof typeof STOCK_REASONS;

export const REASON_LABELS: Record<StockReason, string> = {
  OPENING: 'Opening stock',
  SALE: 'Sold',
  CANCELLATION: 'Order cancelled',
  ...STOCK_REASONS,
};

export type InventoryFilters = { q: string; show: 'all' | 'low' | 'out'; page: number };

export function inventoryFilters(params: Record<string, string | string[] | undefined>): InventoryFilters {
  const one = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : '');
  const show = one('show');
  return {
    q: one('q').trim().slice(0, 80),
    show: show === 'low' || show === 'out' ? show : 'all',
    page: Math.max(1, Math.min(1000, Number(one('page')) || 1)),
  };
}

/** Variants matching the filters. Low stock compares each variant with its own threshold, so it is done in SQL. */
async function matchingIds({ q, show }: Omit<InventoryFilters, 'page'>) {
  const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
  const rows = await db().$queryRaw<{ id: string }[]>`
    select v.id from "ProductVariant" v join "Product" p on p.id = v."productId"
    where p."deletedAt" is null
      and (${q} = '' or p.name ilike ${like} or v.sku ilike ${like} or coalesce(v."partNumber", '') ilike ${like})
      and (${show} = 'all' or (${show} = 'out' and v.stock <= 0) or (${show} = 'low' and v.stock <= v."lowStockAt"))
    order by (v.stock <= v."lowStockAt") desc, v.stock asc, p.name asc, v."sortOrder" asc`;
  return rows.map((row) => row.id);
}

const rowSelect = {
  id: true,
  name: true,
  sku: true,
  stock: true,
  lowStockAt: true,
  isActive: true,
  product: {
    select: {
      id: true,
      name: true,
      status: true,
      images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
    },
  },
  stockMovements: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
} satisfies Prisma.ProductVariantSelect;

export async function listInventory(filters: InventoryFilters) {
  const ids = await matchingIds(filters);
  const pageIds = ids.slice((filters.page - 1) * PAGE_SIZE, filters.page * PAGE_SIZE);
  const rows = await db().productVariant.findMany({ where: { id: { in: pageIds } }, select: rowSelect });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const [low, out] = await Promise.all([
    db().$queryRaw<
      { n: bigint }[]
    >`select count(*) n from "ProductVariant" v join "Product" p on p.id = v."productId" where p."deletedAt" is null and v.stock <= v."lowStockAt" and v.stock > 0`,
    db().$queryRaw<
      { n: bigint }[]
    >`select count(*) n from "ProductVariant" v join "Product" p on p.id = v."productId" where p."deletedAt" is null and v.stock <= 0`,
  ]);
  return {
    rows: pageIds.map((id) => byId.get(id)!).filter(Boolean),
    total: ids.length,
    low: Number(low[0]?.n ?? 0),
    out: Number(out[0]?.n ?? 0),
  };
}
export type InventoryRow = Awaited<ReturnType<typeof listInventory>>['rows'][number];

export async function exportInventory(filters: Omit<InventoryFilters, 'page'>) {
  const ids = await matchingIds(filters);
  const rows = await db().productVariant.findMany({ where: { id: { in: ids } }, select: rowSelect });
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.map((id) => byId.get(id)!).filter(Boolean);
}

export async function movements({ variantId, page }: { variantId?: string; page: number }) {
  const where: Prisma.StockMovementWhereInput = variantId ? { variantId } : {};
  const [rows, total] = await Promise.all([
    db().stockMovement.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        change: true,
        reason: true,
        note: true,
        createdAt: true,
        user: { select: { name: true, email: true } },
        order: { select: { id: true, number: true } },
        variant: {
          select: {
            id: true,
            name: true,
            sku: true,
            stock: true,
            product: { select: { id: true, name: true } },
          },
        },
      },
    }),
    db().stockMovement.count({ where }),
  ]);
  return { rows, total };
}

export class StockChanged extends Error {}

/**
 * Sets a variant's stock to a counted number, or adds to it. Saved only if the stock is still what staff
 * saw, so an order placed meanwhile is never overwritten.
 */
export async function changeStock(
  input: { variantId: string; seen: number; next: number; reason: ManualReason; note: string | null },
  userId: string,
) {
  return db().$transaction(async (tx) => {
    const change = input.next - input.seen;
    if (change === 0) return 0;
    const updated = await tx.productVariant.updateMany({
      where: { id: input.variantId, stock: input.seen },
      data: { stock: input.next },
    });
    if (!updated.count) throw new StockChanged();
    await tx.stockMovement.create({
      data: { variantId: input.variantId, change, reason: input.reason, userId, note: input.note },
    });
    const variant = await tx.productVariant.findUniqueOrThrow({
      where: { id: input.variantId },
      select: { sku: true, product: { select: { name: true } } },
    });
    await logActivity(
      {
        userId,
        action: 'update',
        entity: 'stock',
        entityId: input.variantId,
        before: { stock: input.seen },
        after: { stock: input.next },
        details: { name: variant.product.name, sku: variant.sku, reason: STOCK_REASONS[input.reason] },
      },
      tx,
    );
    return change;
  });
}

export async function setThreshold(variantId: string, lowStockAt: number, userId: string) {
  const before = await db().productVariant.findUnique({
    where: { id: variantId },
    select: { lowStockAt: true, sku: true },
  });
  if (!before || before.lowStockAt === lowStockAt) return;
  await db().productVariant.update({ where: { id: variantId }, data: { lowStockAt } });
  await logActivity({
    userId,
    action: 'update',
    entity: 'stock',
    entityId: variantId,
    before: { lowStockAt: before.lowStockAt },
    after: { lowStockAt },
    details: { sku: before.sku },
  });
}
