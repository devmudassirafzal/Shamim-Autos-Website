import { ChevronLeft, ChevronRight, Plus, Settings2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { BookingCalendar, statusTone } from '@/components/admin/bookings/BookingCalendar';
import { ListSearch } from '@/components/admin/ListSearch';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { STAFF_BOOKING_STATUS } from '@/lib/booking-status';
import { DAY_PATTERN, pakistanDay } from '@/lib/slots';
import {
  bookableServices,
  blockedDates,
  type CalendarView,
  calendarBookings,
  stepDay,
  viewRange,
} from '@/server/admin/bookings';
import { hrefWith, listBookings } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Bookings' };

const VIEWS = ['day', 'week', 'month', 'list'] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = { day: 'Day', week: 'Week', month: 'Month', list: 'List' };

const format = (value: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));

const title = (view: CalendarView, from: string, to: string, day: string) => {
  if (view === 'day') return format(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  if (view === 'month') return format(day, { month: 'long', year: 'numeric' });
  const last = new Date(Date.parse(`${to}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  return `${format(from, { day: 'numeric', month: 'short' })} – ${format(last, { day: 'numeric', month: 'short', year: 'numeric' })}`;
};

const pill =
  'inline-flex h-8 items-center gap-2 rounded-pill border border-line-strong px-3 type-small transition-colors duration-fast hover:border-fg aria-[current=page]:border-neon aria-[current=page]:bg-neon/10';

export default async function BookingsPage({ searchParams }: PageProps<'/admin/bookings'>) {
  await requireAdmin('bookings', '/admin/bookings');
  const params = await searchParams;
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : undefined);
  const base = '/admin/bookings';
  const view: View = VIEWS.includes(value('view') as View)
    ? (value('view') as View)
    : value('q') || value('range')
      ? 'list'
      : 'week';
  const day = DAY_PATTERN.test(value('date') ?? '') ? value('date')! : pakistanDay(new Date());
  const serviceId = value('service');

  const viewLinks = (
    <FilterLinks
      label="View"
      items={VIEWS.map((item) => ({
        href: hrefWith(base, {}, { view: item, ...(item === 'list' ? {} : { date: day }) }),
        label: VIEW_LABEL[item],
        active: item === view,
      }))}
    />
  );

  const header = (
    <PageHeader
      title="Bookings"
      text="Oil changes and installations, booked on the website or at the counter."
      actions={
        <>
          <Button asChild size="sm" variant="secondary">
            <Link href="/admin/bookings/settings">
              <Settings2 aria-hidden className="size-4" /> Hours and closed days
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/admin/bookings/new">
              <Plus aria-hidden className="size-4" /> New booking
            </Link>
          </Button>
        </>
      }
    />
  );

  if (view !== 'list') {
    const { from, to } = viewRange(view, day);
    const [services, bookings, closedDays] = await Promise.all([
      bookableServices(),
      calendarBookings(from, to, serviceId),
      blockedDates(),
    ]);
    const closed = new Map(
      closedDays.map((item) => [item.date.toISOString().slice(0, 10), item.reason ?? 'Closed']),
    );
    const link = (changes: Record<string, string>) =>
      hrefWith(base, { view, date: day, ...(serviceId ? { service: serviceId } : {}) }, changes);
    const counted = bookings.filter((booking) => !['CANCELLED', 'NO_SHOW'].includes(booking.status)).length;

    return (
      <>
        {header}
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {viewLinks}
            <div className="flex items-center gap-2">
              <Button asChild size="sm" variant="ghost">
                <Link href={link({ date: stepDay(view, day, -1) })} aria-label={`Previous ${view}`}>
                  <ChevronLeft aria-hidden className="size-4" />
                </Link>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href={link({ date: pakistanDay(new Date()) })}>Today</Link>
              </Button>
              <Button asChild size="sm" variant="ghost">
                <Link href={link({ date: stepDay(view, day, 1) })} aria-label={`Next ${view}`}>
                  <ChevronRight aria-hidden className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="type-h4">{title(view, from, to, day)}</h2>
            <p className="text-muted type-small">
              {counted} booking{counted === 1 ? '' : 's'}
            </p>
          </div>
          <nav aria-label="Services" className="flex flex-wrap gap-2">
            <Link
              href={hrefWith(base, { view, date: day }, {})}
              aria-current={!serviceId ? 'page' : undefined}
              className={pill}
            >
              All services
            </Link>
            {services.map((service) => (
              <Link
                key={service.id}
                href={hrefWith(base, { view, date: day, service: service.id }, {})}
                aria-current={serviceId === service.id ? 'page' : undefined}
                className={pill}
              >
                <span aria-hidden className="size-2.5 rounded-full" style={{ background: service.colour }} />
                {service.name}
              </Link>
            ))}
          </nav>
          <BookingCalendar
            view={view}
            from={from}
            to={to}
            day={day}
            bookings={bookings}
            services={services}
            closed={closed}
            dayHref={(target) => link({ view: 'day', date: target })}
          />
        </Panel>
      </>
    );
  }

  const { rows, total, page, pages } = await listBookings(params);
  const range = value('range');

  return (
    <>
      {header}
      <Panel>
        {viewLinks}
        <div className="grid gap-3">
          <ListSearch
            action={base}
            label="Search bookings"
            placeholder="Reference, name or mobile"
            value={value('q')}
            keep={{ view: 'list' }}
          />
          <FilterLinks
            label="When"
            items={[
              {
                href: hrefWith(base, {}, { view: 'list' }),
                label: 'Coming up',
                active: !range && !value('q') && !value('day'),
              },
              {
                href: hrefWith(base, {}, { view: 'list', range: 'today' }),
                label: 'Today',
                active: range === 'today',
              },
              {
                href: hrefWith(base, {}, { view: 'list', range: 'past' }),
                label: 'Past',
                active: range === 'past',
              },
            ]}
          />
        </div>
        <p className="text-muted type-small" role="status">
          {total} booking{total === 1 ? '' : 's'}
        </p>
        {rows.length ? (
          <TableWrap label="Bookings">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>When</th>
                  <th>Service</th>
                  <th>Customer</th>
                  <th>Car</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((booking) => (
                  <tr key={booking.id} className={tableClasses.row}>
                    <td>
                      <Link href={`/admin/bookings/${booking.id}`} className="hover:underline">
                        {formatDateTime(booking.startsAt)}
                      </Link>
                      <span className="block font-mono type-mono-label text-muted">{booking.reference}</span>
                    </td>
                    <td>
                      {booking.service.name}
                      {booking.package && (
                        <span className="block type-mono-label text-muted">{booking.package.name}</span>
                      )}
                    </td>
                    <td>
                      {booking.contactName}
                      <span className="block type-mono-label text-muted">{booking.contactPhone}</span>
                    </td>
                    <td className="text-muted">{booking.vehicle ?? '—'}</td>
                    <td>
                      <Tag tone={statusTone(booking.status)}>{STAFF_BOOKING_STATUS[booking.status]}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty
            title="No bookings here"
            text="Bookings made on the service pages or at the counter show here."
          />
        )}
        {pages > 1 && (
          <Pagination
            page={page}
            total={pages}
            hrefFor={(to) => hrefWith(base, params, { page: String(to) })}
          />
        )}
      </Panel>
    </>
  );
}
