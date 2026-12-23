import { NextResponse } from 'next/server';
import { quoteRequestSchema } from '@/lib/quote';
import { buildQuote } from '@/server/quote';
import { allowRequest } from '@/server/rate-limit';

/** Prices the cart. The browser keeps only ids and quantities. */
export async function POST(request: Request) {
  if (!(await allowRequest('quote')))
    return NextResponse.json({ message: 'Too many requests' }, { status: 429 });
  const parsed = quoteRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: 'Bad cart' }, { status: 400 });
  const { quote } = await buildQuote(parsed.data);
  return NextResponse.json(quote, { headers: { 'Cache-Control': 'private, no-store' } });
}
