import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { can } from '@/lib/admin-roles';
import { getAdmin } from '@/server/admin/session';
import { db } from '@/server/db';
import { detectFileType, privateFileUrl } from '@/server/private-files';

/** Shows a payment screenshot to signed-in staff. Customers' files never have a public address. */
export async function GET(_request: Request, { params }: RouteContext<'/admin/files/payment/[orderId]'>) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'orders')) return new NextResponse('Not found', { status: 404 });
  const { orderId } = await params;
  const payment = await db().payment.findFirst({
    where: { orderId, proofCloudinaryId: { not: null } },
    orderBy: { submittedAt: 'desc' },
    select: { proofCloudinaryId: true },
  });
  const id = payment?.proofCloudinaryId;
  if (!id) return new NextResponse('Not found', { status: 404 });

  const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
  if (!id.startsWith('local:')) return NextResponse.redirect(privateFileUrl(id), { headers });
  const bytes = await readFile(privateFileUrl(id)).catch(() => null);
  const type = bytes && detectFileType(bytes);
  if (!bytes || !type) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(bytes), { headers: { ...headers, 'Content-Type': type.mime } });
}
