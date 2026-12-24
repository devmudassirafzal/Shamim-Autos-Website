import { CalendarPlus, CircleSlash } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DrawnCheck } from '@/components/order/DrawnCheck';
import { BookingActions } from '@/components/services/BookingActions';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { getStoreInfo } from '@/server/store-info';
import { site, whatsappLink } from '@/config/site';
import { BOOKING_STATUS, formatBookingTime } from '@/lib/booking-text';
import { formatPaisa } from '@/lib/money';
import { bookingAddons, bookingChoice } from '@/server/booking-notify';
import { changeAllowed, getOwnBooking } from '@/server/bookings';
import { allowRequest } from '@/server/rate-limit';
import { getAccount } from '@/server/session';

export const metadata: Metadata = {
  title: 'Your booking',
  robots: { index: false },
  referrer: 'no-referrer',
};

type Props = {
  params: Promise<{ reference: string }>;
  searchParams: Promise<{ key?: string; new?: string }>;
};

export default async function BookingPage({ params, searchParams }: Props) {
  const [{ reference }, { key, new: fresh }] = await Promise.all([params, searchParams]);
  if (!(await allowRequest('booking-change'))) notFound();
  const account = await getAccount();
  const booking = await getOwnBooking(reference, key, account?.customerId ?? null);
  const store = await getStoreInfo();
  if (!booking) notFound();

  const { allowed, cutoffHours } = await changeAllowed(booking);
  const cancelled = booking.status === 'CANCELLED';
  const isNew = fresh === '1' && !cancelled;
  const when = formatBookingTime(booking.startsAt);
  const choice = bookingChoice(booking);
  const addons = bookingAddons(booking.addons);
  const keyQuery = key ? `?key=${encodeURIComponent(key)}` : '';
  // No private link: a shared message can be forwarded to anyone.
  const share = `I booked ${booking.service.name.toLowerCase()} at ${site.name} for ${when}. ${site.url}/services/${booking.service.slug}`;

  const rows: [string, string][] = [
    ['Service', booking.service.name],
    ...(choice ? ([['Choice', choice]] as [string, string][]) : []),
    ...(booking.vehicle ? ([['Car', booking.vehicle]] as [string, string][]) : []),
    ...addons.map(
      (addon) =>
        [
          `+ ${addon.name}`,
          addon.pricePaisa === null ? 'Price on request' : formatPaisa(addon.pricePaisa),
        ] as [string, string],
    ),
    ...(booking.products ? ([['Products', booking.products]] as [string, string][]) : []),
    ...(booking.notes ? ([['Notes', booking.notes]] as [string, string][]) : []),
  ];

  return (
    <div className="container-page grid max-w-3xl gap-8 py-10 sm:py-16">
      <header className="grid justify-items-center gap-4 text-center">
        {isNew ? (
          <DrawnCheck />
        ) : cancelled ? (
          <CircleSlash className="size-16 text-muted" aria-hidden />
        ) : null}
        <h1 className="type-h1">
          {isNew
            ? `You're booked, ${booking.contactName.split(' ')[0]}`
            : cancelled
              ? 'Booking cancelled'
              : 'Your booking'}
        </h1>
        <p className="grid gap-1 rounded-card border border-line-strong bg-surface px-8 py-4">
          <span className="type-mono-label text-muted">{BOOKING_STATUS[booking.status]}</span>
          <span
            className={
              cancelled
                ? 'font-display text-xl font-bold text-muted line-through'
                : 'font-display text-xl font-bold text-accent-ink sm:text-2xl'
            }
          >
            {when}
          </span>
          <span className="font-mono text-muted type-small">{booking.reference}</span>
        </p>
        {isNew && (
          <p className="max-w-md text-muted type-body">
            {booking.contactEmail
              ? `We have sent the details to ${booking.contactEmail}${booking.reminderSentAt ? '' : ', and we will remind you the day before'}.`
              : 'Save this page or your booking number. We will call you if anything changes.'}
          </p>
        )}
      </header>

      <section
        aria-labelledby="details"
        className="grid gap-4 rounded-card border border-line bg-surface p-5 sm:p-8"
      >
        <h2 id="details" className="type-h3">
          Details
        </h2>
        <dl className="grid gap-3">
          {rows.map(([term, value]) => (
            <div
              key={term}
              className="grid gap-1 border-b border-line pb-3 last:border-0 last:pb-0 sm:grid-cols-[10rem_minmax(0,1fr)]"
            >
              <dt className="text-muted type-small">{term}</dt>
              <dd className="break-words type-body">{value}</dd>
            </div>
          ))}
        </dl>
        {!cancelled && (
          <p className="text-muted type-small">
            Pay at the shop when the work is done.{store.address ? ` We are at ${store.address}.` : ''}
          </p>
        )}
      </section>

      {!cancelled && (
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild>
            <a href={`/bookings/${booking.reference}/calendar${keyQuery}`} download>
              <CalendarPlus aria-hidden />
              Add to calendar
            </a>
          </Button>
          <WhatsAppButton href={`https://wa.me/?text=${encodeURIComponent(share)}`}>
            Share on WhatsApp
          </WhatsAppButton>
        </div>
      )}

      {!cancelled && booking.status !== 'COMPLETED' && booking.status !== 'NO_SHOW' && (
        <section aria-labelledby="change" className="grid gap-4 rounded-card border border-line p-5 sm:p-8">
          <h2 id="change" className="type-h4">
            Need to change it?
          </h2>
          {allowed ? (
            <BookingActions
              reference={booking.reference}
              bookingKey={key}
              service={booking.service.slug}
              cutoffHours={cutoffHours}
              startsAt={booking.startsAt.toISOString()}
            />
          ) : (
            <div className="grid gap-3">
              <p className="text-muted type-body">
                {cutoffHours > 0
                  ? `Bookings can be changed online until ${cutoffHours} hours before they start. Please call or message us instead.`
                  : 'This booking can no longer be changed online. Please call or message us.'}
              </p>
              <WhatsAppButton
                className="justify-self-start"
                href={whatsappLink(`Hi Shamim Autos, I need to change my booking ${booking.reference}.`)}
              >
                Message us
              </WhatsAppButton>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        {account && (
          <Button asChild variant="secondary">
            <Link href="/account/bookings">All your bookings</Link>
          </Button>
        )}
        <Button asChild variant="secondary">
          <Link href="/services">Our services</Link>
        </Button>
      </div>
    </div>
  );
}
