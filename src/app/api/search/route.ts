import { NextResponse } from 'next/server';
import { allowRequest } from '@/server/rate-limit';
import { quickSearch } from '@/server/search';
import { getSavedVehicle } from '@/server/vehicle';

export async function GET(request: Request) {
  if (!(await allowRequest('search')))
    return NextResponse.json({ message: 'Too many searches. Wait a minute and try again.' }, { status: 429 });
  const q = new URL(request.url).searchParams.get('q') ?? '';
  const results = await quickSearch(q, await getSavedVehicle());
  return NextResponse.json(results, { headers: { 'Cache-Control': 'private, max-age=30' } });
}
