import { toCsv } from '@/lib/product-import';
import { logActivity } from '@/server/admin/activity';
import { exportInventory, inventoryFilters } from '@/server/admin/inventory';
import { can } from '@/lib/admin-roles';
import { getAdmin } from '@/server/admin/session';

/** The stock list as a CSV, with the same filters as the page. */
export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'catalogue')) return new Response('Not allowed', { status: 403 });
  const filters = inventoryFilters(Object.fromEntries(new URL(request.url).searchParams));
  const rows = await exportInventory(filters);
  await logActivity({
    userId: admin.userId,
    action: 'export',
    entity: 'stock',
    details: { rows: rows.length, show: filters.show },
  });
  const csv = toCsv([
    ['Product', 'Option', 'SKU', 'Stock', 'Low stock at', 'State', 'Last change'],
    ...rows.map((row) => [
      row.product.name,
      row.name,
      row.sku,
      String(row.stock),
      String(row.lowStockAt),
      row.stock <= 0 ? 'Out of stock' : row.stock <= row.lowStockAt ? 'Low' : 'OK',
      row.stockMovements[0]?.createdAt.toISOString().slice(0, 10) ?? '',
    ]),
  ]);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="stock-${filters.show}-${day}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
