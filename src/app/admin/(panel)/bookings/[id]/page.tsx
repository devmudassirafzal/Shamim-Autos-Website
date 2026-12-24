import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { statusTone } from '@/components/admin/bookings/BookingCalendar';
import { BookingNote, BookingStatusButtons } from '@/components/admin/bookings/BookingControls';
import { PageHeader, Panel, Tag } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/admin-format';
import { nextBookingStatuses, STAFF_BOOKING_STATUS } from '@/lib/booking-status';
import { formatBookingTime, formatClock } from '@/lib/booking-text';
import { formatPaisa } from '@/lib/money';
import { formatMobile } from '@/lib/phone';
import { bookingWhatsapp, getAdminBooking } from '@/server/admin/bookings';
import { requireAdmin } from '@/server/admin/session';
import { bookingAddons } from '@/server/booking-notify';

export const metadata: Metadata = { title: 'Booking' };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 type-small">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function BookingPage({ params }: PageProps<'/admin/bookings/[id]'>) {
  const { id } = await params;
  await requireAdmin('bookings', `/admin/bookings/${id}`);
  const booking = await getAdminBooking(id);
  if (!booking) notFound();
  const whatsapp = await bookingWhatsapp(booking);
  const addons = bookingAddons(booking.addons);
  const day = new Date(booking.startsAt.getTime() + 5 * 3600_000).toISOString().slice(0, 10);

  return (
    <>
      <PageHeader
        back={{ href: `/admin/bookings?view=day&date=${day}`, label: 'That day' }}
        title={booking.reference}
        text={`${booking.service.name}, ${formatBookingTime(booking.startsAt)} to ${formatClock(booking.endsAt)}`}
      />
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel
            title="Status"
            action={<Tag tone={statusTone(booking.status)}>{STAFF_BOOKING_STATUS[booking.status]}</Tag>}
          >
            <BookingStatusButtons
              bookingId={booking.id}
              next={nextBookingStatuses(booking.status)}
              whatsapp={whatsapp}
            />
          </Panel>
          <Panel title="The job">
            <dl className="grid gap-2">
              <Row label="Service">{booking.service.name}</Row>
              {booking.package && <Row label="Package">{booking.package.name}</Row>}
              {booking.serviceItem && <Row label="Work">{booking.serviceItem}</Row>}
              {booking.oilPreference && <Row label="Oil">{booking.oilPreference}</Row>}
              {addons.length > 0 && (
                <Row label="Extras">
                  {addons.map((addon) => (
                    <span key={addon.name} className="block">
                      {addon.name}
                      {addon.pricePaisa !== null && (
                        <span className="text-muted"> · {formatPaisa(addon.pricePaisa)}</span>
                      )}
                    </span>
                  ))}
                </Row>
              )}
              {booking.products && <Row label="Products">{booking.products}</Row>}
              {booking.notes && <Row label="Their note">{booking.notes}</Row>}
              <Row label="Made">
                {formatDateTime(booking.createdAt)}
                {booking.walkIn ? ' by staff (walk-in or phone)' : ' on the website'}
              </Row>
              {booking.quote && (
                <Row label="From quote">
                  <Link
                    href={`/admin/quotes/${booking.quote.id}`}
                    className="text-accent-ink hover:underline"
                  >
                    {booking.quote.reference}
                  </Link>
                </Row>
              )}
            </dl>
          </Panel>
        </div>
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Customer">
            <dl className="grid gap-2">
              <Row label="Name">
                {booking.customer ? (
                  <Link
                    href={`/admin/customers/${booking.customer.id}`}
                    className="text-accent-ink hover:underline"
                  >
                    {booking.contactName}
                  </Link>
                ) : (
                  booking.contactName
                )}
              </Row>
              <Row label="Mobile">
                <a href={`tel:${booking.contactPhone}`} className="hover:underline">
                  {formatMobile(booking.contactPhone)}
                </a>
              </Row>
              {booking.contactEmail && <Row label="Email">{booking.contactEmail}</Row>}
              {booking.vehicle && <Row label="Car">{booking.vehicle}</Row>}
              {booking.customer && (
                <Row label="History">
                  {booking.customer._count.bookings} booking
                  {booking.customer._count.bookings === 1 ? '' : 's'}, {booking.customer._count.orders} order
                  {booking.customer._count.orders === 1 ? '' : 's'}
                </Row>
              )}
              {booking.customer?.tags.length ? (
                <Row label="Tags">
                  <span className="flex flex-wrap gap-1">
                    {booking.customer.tags.map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </span>
                </Row>
              ) : null}
            </dl>
          </Panel>
          <Panel title="Notes">
            <BookingNote bookingId={booking.id} note={booking.staffNote ?? ''} />
          </Panel>
        </div>
      </div>
    </>
  );
}
