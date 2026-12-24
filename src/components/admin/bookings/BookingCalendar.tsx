import Link from 'next/link';
import type { BookingStatus } from '@/generated/prisma/enums';
import { Tag } from '@/components/admin/ui';
import { STAFF_BOOKING_STATUS } from '@/lib/booking-status';
import { formatClock } from '@/lib/booking-text';
import { addDays, pakistanDay } from '@/lib/slots';
import { cn } from '@/lib/utils';
import type { CalendarBooking, CalendarService, CalendarView } from '@/server/admin/bookings';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dayLabel = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const longLabel = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

const isOff = (status: BookingStatus) => status === 'CANCELLED' || status === 'NO_SHOW';

export const statusTone = (status: BookingStatus) =>
  isOff(status) ? 'bad' : status === 'COMPLETED' ? 'good' : status === 'REQUESTED' ? 'warn' : 'info';

type Props = {
  view: CalendarView;
  from: string;
  to: string;
  /** The day the view is about: the month's own days are shown brighter. */
  day: string;
  bookings: CalendarBooking[];
  services: CalendarService[];
  closed: Map<string, string>;
  dayHref: (day: string) => string;
};

function Chip({
  booking,
  service,
  full,
}: {
  booking: CalendarBooking;
  service: CalendarService | undefined;
  full?: boolean;
}) {
  return (
    <Link
      href={`/admin/bookings/${booking.id}`}
      className={cn(
        'group grid min-w-0 gap-0.5 rounded-control border border-l-4 border-line bg-carbon px-2 py-1.5 transition-colors duration-fast hover:border-line-strong',
        isOff(booking.status) && 'border-dashed bg-transparent',
      )}
      style={{ borderLeftColor: service?.colour }}
    >
      <span className="flex min-w-0 items-center gap-2 type-small">
        <span className="shrink-0 font-medium tabular-nums">{formatClock(booking.startsAt)}</span>
        <span className={cn('truncate', isOff(booking.status) && 'line-through')}>{booking.contactName}</span>
      </span>
      <span className="truncate type-mono-label text-muted">
        {service?.name ?? 'Service'}
        {booking.package && ` · ${booking.package.name}`}
        {booking.walkIn && ' · walk-in'}
      </span>
      {full && (
        <span className="flex flex-wrap items-center gap-2 pt-1">
          <Tag tone={statusTone(booking.status)}>{STAFF_BOOKING_STATUS[booking.status]}</Tag>
          {booking.vehicle && <span className="text-muted type-small">{booking.vehicle}</span>}
          <span className="font-mono type-mono-label text-muted">{booking.reference}</span>
        </span>
      )}
    </Link>
  );
}

function days(from: string, to: string) {
  const list: string[] = [];
  for (let day = from; day < to; day = addDays(day, 1)) list.push(day);
  return list;
}

export function BookingCalendar({ view, from, to, day, bookings, services, closed, dayHref }: Props) {
  const byId = new Map(services.map((service) => [service.id, service]));
  const today = pakistanDay(new Date());
  const onDay = (value: string) => bookings.filter((booking) => pakistanDay(booking.startsAt) === value);

  if (view === 'day') {
    const list = onDay(day);
    return (
      <section aria-label={longLabel.format(new Date(`${day}T00:00:00Z`))} className="grid gap-3">
        {closed.has(day) && (
          <p className="rounded-card border border-warn-ink/40 p-3 text-warn-ink type-small">
            Closed for bookings: {closed.get(day)}
          </p>
        )}
        {list.length ? (
          <ol className="grid gap-2">
            {list.map((booking) => (
              <li key={booking.id}>
                <Chip booking={booking} service={byId.get(booking.serviceId)} full />
              </li>
            ))}
          </ol>
        ) : (
          <p className="py-8 text-center text-muted type-body">No bookings on this day.</p>
        )}
      </section>
    );
  }

  if (view === 'week')
    return (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7 xl:gap-2">
        {days(from, to).map((value) => {
          const list = onDay(value);
          return (
            <section
              key={value}
              aria-label={longLabel.format(new Date(`${value}T00:00:00Z`))}
              className={cn(
                'grid min-w-0 content-start gap-2 rounded-card border border-line p-2',
                value === today && 'border-accent-ink/60',
              )}
            >
              <Link
                href={dayHref(value)}
                className="flex items-baseline justify-between gap-2 hover:text-accent-ink"
              >
                <span className="font-medium type-small">
                  {dayLabel.format(new Date(`${value}T00:00:00Z`))}
                </span>
                <span className="type-mono-label text-muted">{list.length || ''}</span>
              </Link>
              {closed.has(value) && <span className="type-mono-label text-warn-ink">Closed</span>}
              {list.map((booking) => (
                <Chip key={booking.id} booking={booking} service={byId.get(booking.serviceId)} />
              ))}
            </section>
          );
        })}
      </div>
    );

  const month = day.slice(0, 7);
  return (
    <div className="grid gap-1">
      <div className="grid grid-cols-7 gap-1" aria-hidden>
        {WEEKDAYS.map((name) => (
          <span key={name} className="px-1 type-mono-label text-muted">
            {name}
          </span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {days(from, to).map((value) => {
          const list = onDay(value);
          const active = list.filter((booking) => !isOff(booking.status));
          const label = `${longLabel.format(new Date(`${value}T00:00:00Z`))}: ${list.length} booking${list.length === 1 ? '' : 's'}`;
          return (
            <li
              key={value}
              className={cn(
                'min-h-16 min-w-0 rounded-control border border-line p-1 sm:min-h-24 sm:p-1.5',
                !value.startsWith(month) && 'opacity-50',
                value === today && 'border-accent-ink/60',
                closed.has(value) && 'border-warn-ink/40',
              )}
            >
              <Link href={dayHref(value)} aria-label={label} className="grid gap-1 hover:text-accent-ink">
                <span className="flex items-center justify-between gap-1">
                  <span className="tabular-nums type-small">{Number(value.slice(8))}</span>
                  {list.length > 0 && (
                    <span className="rounded-pill bg-graphite px-1.5 type-mono-label tabular-nums sm:hidden">
                      {list.length}
                    </span>
                  )}
                </span>
                <span className="hidden gap-1 sm:grid">
                  {active.slice(0, 3).map((booking) => (
                    <span
                      key={booking.id}
                      className="truncate border-l-2 pl-1 type-mono-label"
                      style={{ borderLeftColor: byId.get(booking.serviceId)?.colour }}
                    >
                      {formatClock(booking.startsAt)} {booking.contactName.split(' ')[0]}
                    </span>
                  ))}
                  {list.length > 3 && (
                    <span className="type-mono-label text-muted">+{list.length - 3} more</span>
                  )}
                  {closed.has(value) && <span className="type-mono-label text-warn-ink">Closed</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
