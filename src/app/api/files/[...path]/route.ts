import { NextResponse } from 'next/server';
import { readLocalPublicImage } from '@/server/private-files';

/** Product pictures saved on this computer when Cloudinary is not set up (LOCAL_FILES_DIR). */
export async function GET(_request: Request, { params }: RouteContext<'/api/files/[...path]'>) {
  const file = await readLocalPublicImage((await params).path);
  if (!file) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(file.bytes), {
    headers: { 'Content-Type': file.mime, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}
