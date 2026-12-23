import { NextResponse } from 'next/server';
import { getCards } from '@/server/catalogue';
import { getSavedVehicle } from '@/server/vehicle';

const ID = /^[a-z0-9]{20,32}$/;

/** Cards for the wishlist, compare list and recently viewed, which the browser keeps as ids. */
export async function GET(request: Request) {
  const ids = (new URL(request.url).searchParams.get('ids') ?? '')
    .split(',')
    .filter((id) => ID.test(id))
    .slice(0, 24);
  const cards = await getCards([...new Set(ids)], await getSavedVehicle());
  return NextResponse.json({ cards }, { headers: { 'Cache-Control': 'private, no-store' } });
}
