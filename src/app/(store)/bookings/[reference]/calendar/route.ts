import { getStoreInfo } from '@/server/store-info';
import { site } from '@/config/site';
import { buildIcs } from '@/lib/ics';
import { bookingChoice } from '@/server/booking-notify';
import { bookingLink, getOwnBooking } from '@/server/bookings';
import { allowRequest } from '@/server/rate-limit';
import { getAccount } from '@/server/session';

type Context = { params: Promise<{ reference: string }> };

/** The booking as a calendar file, for "Add to calendar". */
export async function GET(request: Request, { params }: Context) {
  const { reference } = await params;
  if (!(await allowRequest('booking-change'))) return new Response('Too many requests.', { status: 429 });
  const key = new URL(request.url).searchParams.get('key') ?? undefined;
  const account = key ? null : await getAccount();
  const booking = await getOwnBooking(reference, key, account?.customerId ?? null);
  if (!booking) return new Response('Not found.', { status: 404 });

  const choice = bookingChoice(booking);
  const file = buildIcs({
    uid: `${booking.reference}@${new URL(site.url).hostname}`,
    title: `${booking.service.name}, ${site.shortName}`,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    description: [
      `Booking ${booking.reference}`,
      choice,
      booking.vehicle && `Car: ${booking.vehicle}`,
      `Questions? Call or WhatsApp ${site.phone.display}.`,
    ]
      .filter(Boolean)
      .join('\n'),
    location: (await getStoreInfo()).address ?? site.name,
    url: bookingLink(booking),
    sequence: Math.floor(booking.updatedAt.getTime() / 1000) % 2_147_483_647,
    cancelled: booking.status === 'CANCELLED',
  });
  return new Response(file, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${booking.reference}.ics"`,
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
}
