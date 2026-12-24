import { can } from '@/lib/admin-roles';
import { PAYMENT_LABEL } from '@/lib/order-status';
import { toCsv } from '@/lib/product-import';
import { reportRange } from '@/lib/report-range';
import type { PaymentMethod } from '@/generated/prisma/client';
import { reportParts } from '@/server/admin/reports';
import { getAdmin } from '@/server/admin/session';

const rupees = (paisa: number | null) => (paisa === null ? '' : (paisa / 100).toFixed(2));

/** One table of the reports page as a CSV, for the same dates. */
export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'money')) return new Response('Not allowed', { status: 403 });
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const { from, to, group } = reportRange(params);

  let rows: (string | number)[][];
  switch (params.report) {
    case 'sales':
      rows = [
        ['Period starting', 'Orders', 'Sales (Rs)'],
        ...(await reportParts.byPeriod(from, to, group)).map((row) => [
          row.period,
          row.orders,
          rupees(row.sales),
        ]),
      ];
      break;
    case 'categories':
      rows = [
        ['Category', 'Items sold', 'Sales (Rs)', 'Profit (Rs)'],
        ...(await reportParts.byCategory(from, to)).map((row) => [
          row.name,
          row.units,
          rupees(row.sales),
          rupees(row.profit),
        ]),
      ];
      break;
    case 'payments':
      rows = [
        ['Payment method', 'Orders', 'Sales (Rs)'],
        ...(await reportParts.byPayment(from, to)).map((row) => [
          PAYMENT_LABEL[row.method as PaymentMethod] ?? row.method,
          row.orders,
          rupees(row.sales),
        ]),
      ];
      break;
    case 'products':
      rows = [
        ['Product', 'SKU', 'Sold', 'Sales (Rs)', 'Profit (Rs)'],
        ...(await reportParts.topProducts(from, to, 500)).map((row) => [
          row.name,
          row.sku,
          row.units,
          rupees(row.sales),
          rupees(row.profit),
        ]),
      ];
      break;
    case 'bookings':
      rows = [
        ['Service', 'Booked', 'Completed', 'No-shows', 'Cancelled'],
        ...(await reportParts.bookingsByService(from, to)).map((row) => [
          row.service,
          row.bookings,
          row.completed,
          row.noShows,
          row.cancelled,
        ]),
      ];
      break;
    default:
      return new Response('Unknown report', { status: 404 });
  }

  return new Response(toCsv(rows), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${params.report}-${from}-to-${to}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
