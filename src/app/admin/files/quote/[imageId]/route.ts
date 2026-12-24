import { readFile } from 'node:fs/promises';
import { NextResponse } from 'next/server';
import { can } from '@/lib/admin-roles';
import { getAdmin } from '@/server/admin/session';
import { db } from '@/server/db';
import { detectFileType, privateFileUrl } from '@/server/private-files';

/** Shows a quote request photo to signed-in staff. Customers' photos never have a public address. */
export async function GET(_request: Request, { params }: RouteContext<'/admin/files/quote/[imageId]'>) {
  const admin = await getAdmin();
  if (!admin || !can(admin.role, 'bookings')) return new NextResponse('Not found', { status: 404 });
  const { imageId } = await params;
  const image = await db().quoteImage.findUnique({ where: { id: imageId }, select: { cloudinaryId: true } });
  if (!image) return new NextResponse('Not found', { status: 404 });

  const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
  const id = image.cloudinaryId;
  if (!id.startsWith('local:')) return NextResponse.redirect(privateFileUrl(id), { headers });
  const bytes = await readFile(privateFileUrl(id)).catch(() => null);
  const type = bytes && detectFileType(bytes);
  if (!bytes || !type) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(bytes), { headers: { ...headers, 'Content-Type': type.mime } });
}
