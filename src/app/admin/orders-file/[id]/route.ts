import { NextResponse } from 'next/server';
import { can } from '@/lib/admin-roles';
import { getAdmin } from '@/server/admin/session';
import { invoicePdf } from '@/server/invoice';
import { getOrderForStaff } from '@/server/order-view';

/** A4 invoice or packing slip for staff. `?kind=slip` gives the slip; `?download` saves instead of opening. */
export async function GET(request: Request, { params }: RouteContext<'/admin/orders-file/[id]'>) {
  const admin = await getAdmin();
  if (!admin) return new NextResponse('Sign in first', { status: 401 });
  if (!can(admin.role, 'orders')) return new NextResponse('Not allowed', { status: 403 });
  const { id } = await params;
  const order = await getOrderForStaff(id);
  if (!order) return new NextResponse('Not found', { status: 404 });

  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'slip' ? 'slip' : 'invoice';
  const bytes = await invoicePdf(order, kind);
  const name = `${kind === 'slip' ? 'packing-slip' : 'invoice'}-${order.number}.pdf`;
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${url.searchParams.has('download') ? 'attachment' : 'inline'}; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
