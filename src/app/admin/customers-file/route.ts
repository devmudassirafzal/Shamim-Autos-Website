import { pakistanDay } from '@/lib/slots';
import { can } from '@/lib/admin-roles';
import { toCsv } from '@/lib/product-import';
import { logActivity } from '@/server/admin/activity';
import { exportCustomers } from '@/server/admin/customers';
import { getAdmin } from '@/server/admin/session';

const rupees = (paisa: number) => (paisa / 100).toFixed(2);

/** The customer list as a CSV, with the same search and tag as the page. */
export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'customers')) return new Response('Not allowed', { status: 403 });
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const rows = await exportCustomers(params);
  await logActivity({
    userId: admin.userId,
    action: 'export',
    entity: 'customers',
    details: { rows: rows.length },
  });
  const csv = toCsv([
    [
      'Name',
      'Mobile',
      'Email',
      'City',
      'Tags',
      'Orders',
      'Spent (Rs)',
      'Last order',
      'Bookings',
      'Account',
      'Blocked',
      'Since',
    ],
    ...rows.map((row) => [
      row.name,
      row.phone,
      row.email ?? '',
      row.city,
      row.tags.join('; '),
      row.orders,
      rupees(row.spent),
      row.lastOrder ? pakistanDay(row.lastOrder) : '',
      row._count.bookings,
      row.userId ? 'Yes' : 'No',
      row.isBlocked ? 'Yes' : 'No',
      pakistanDay(row.createdAt),
    ]),
  ]);
  const day = pakistanDay(new Date());
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="customers-${day}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
