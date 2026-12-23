import { NextResponse } from 'next/server';
import { availableDays } from '@/server/bookings';
import { db } from '@/server/db';
import { allowRequest } from '@/server/rate-limit';
import { getAccount } from '@/server/session';
import { checkKey } from '@/server/signed-keys';

const SLUG = /^[a-z0-9-]{2,40}$/;
const noStore = { 'Cache-Control': 'private, no-store' };

/**
 * Free slots for a service, for the booking form's date picker. When moving a booking, its own reference and key
 * are sent too, so its current place counts as free.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const slug = params.get('service') ?? '';
  if (!SLUG.test(slug)) return NextResponse.json({ days: [] }, { status: 400, headers: noStore });
  if (!(await allowRequest('slots')))
    return NextResponse.json(
      { days: [], message: 'Too many requests. Please wait a minute.' },
      { status: 429 },
    );

  const service = await db().service.findFirst({
    where: { slug, isActive: true, bookable: true },
    select: { id: true },
  });
  if (!service) return NextResponse.json({ days: [] }, { status: 404, headers: noStore });

  let ignore: string | undefined;
  const reference = params.get('reference');
  if (reference) {
    const booking = await db().booking.findUnique({
      where: { reference },
      select: { id: true, customerId: true, serviceId: true },
    });
    const mine =
      booking &&
      booking.serviceId === service.id &&
      (checkKey('booking', booking.id, params.get('key')) ||
        (booking.customerId !== null && (await getAccount())?.customerId === booking.customerId));
    if (mine) ignore = booking.id;
  }
  return NextResponse.json({ days: await availableDays(service.id, ignore) }, { headers: noStore });
}
