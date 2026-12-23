import writeXlsxFile from 'write-excel-file/node';
import { NextResponse } from 'next/server';
import { can } from '@/lib/admin-roles';
import { IMPORT_FIELDS, TEMPLATE_EXAMPLE, toCsv } from '@/lib/product-import';
import { logActivity } from '@/server/admin/activity';
import { exportRows } from '@/server/admin/product-import';
import { getAdmin } from '@/server/admin/session';

/**
 * Product spreadsheets for staff. ?kind=template gives the headings and one example row;
 * ?kind=export gives every product (or ?status=… only some). ?format=csv or xlsx.
 */
export async function GET(request: Request) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'catalogue')) return new NextResponse('Not found', { status: 404 });
  const url = new URL(request.url);
  const format = url.searchParams.get('format') === 'xlsx' ? 'xlsx' : 'csv';
  const withCost = can(admin.role, 'money');
  const fields = IMPORT_FIELDS.filter((field) => withCost || field.key !== 'cost');

  let rows: (string | number)[][];
  let name: string;
  if (url.searchParams.get('kind') === 'template') {
    rows = [fields.map((field) => field.label), fields.map((field) => TEMPLATE_EXAMPLE[field.key])];
    name = 'products-template';
  } else {
    const status = url.searchParams.get('status');
    rows = await exportRows(
      {
        deletedAt: null,
        ...(status === 'ACTIVE' || status === 'DRAFT' || status === 'ARCHIVED' ? { status } : {}),
      },
      withCost,
    );
    name = `products-${new Date().toISOString().slice(0, 10)}`;
    await logActivity({
      userId: admin.userId,
      action: 'export',
      entity: 'products',
      details: { rows: rows.length - 1, format },
    });
  }

  const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
  if (format === 'csv')
    return new NextResponse(toCsv(rows), {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${name}.csv"`,
      },
    });
  const file = await writeXlsxFile(
    rows.map((row, index) =>
      row.map((value) =>
        index === 0 ? { value: String(value), fontWeight: 'bold' as const } : String(value),
      ),
    ),
    { columns: rows[0]!.map(() => ({ width: 22 })), stickyRowsCount: 1 },
  ).toBuffer();
  return new NextResponse(new Uint8Array(file), {
    headers: {
      ...headers,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${name}.xlsx"`,
    },
  });
}
