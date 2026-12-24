import { NextResponse } from 'next/server';
import { can } from '@/lib/admin-roles';
import { getAdmin } from '@/server/admin/session';
import { storePublicImage } from '@/server/private-files';

const MAX_BYTES = 5 * 1024 * 1024;
const FOLDERS = new Set(['products', 'categories', 'brands', 'content']);

/** Pictures for the catalogue and the site's pages, sent one at a time by the admin forms. The browser shrinks them first. */
export async function POST(request: Request) {
  const admin = await getAdmin();
  const form = await request.formData().catch(() => null);
  const folder = String(form?.get('folder') ?? 'products');
  // Pictures for pages and the blog belong to the Content area; the rest to the catalogue.
  if (!admin || !can(admin.role, folder === 'content' ? 'content' : 'catalogue'))
    return NextResponse.json({ ok: false, message: 'Please sign in again.' }, { status: 401 });
  const file = form?.get('file');
  const width = Number(form?.get('width'));
  const height = Number(form?.get('height'));
  if (!(file instanceof File) || !FOLDERS.has(folder) || !(width > 0 && height > 0))
    return NextResponse.json({ ok: false, message: 'Choose a picture to upload.' }, { status: 400 });
  if (file.size > MAX_BYTES)
    return NextResponse.json({ ok: false, message: 'That picture is over 5 MB.' }, { status: 413 });
  try {
    const image = await storePublicImage(folder, Buffer.from(await file.arrayBuffer()), {
      width: Math.round(width),
      height: Math.round(height),
    });
    return NextResponse.json({ ok: true, ...image });
  } catch (error) {
    const message =
      error instanceof Error && error.message === 'Unsupported file type'
        ? 'Use a JPG, PNG or WebP picture.'
        : 'The picture could not be saved. Try again.';
    if (!(error instanceof Error && error.message === 'Unsupported file type'))
      console.error('Admin upload failed', error);
    return NextResponse.json({ ok: false, message }, { status: 400 });
  }
}
