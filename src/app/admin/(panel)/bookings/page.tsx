import type { Metadata } from 'next';
import { ListSearch } from '@/components/admin/ListSearch';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { BOOKING_STATUS } from '@/lib/booking-text';
import { hrefWith, listBookings } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Bookings' };

export default async function BookingsPage({ searchParams }: PageProps<'/admin/bookings'>) {
  await requireAdmin('bookings', '/admin/bookings');
  const params = await searchParams;
  const { rows, total, page, pages } = await listBookings(params);
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : undefined);
  const base = '/admin/bookings';
  const range = value('range');

  return (
    <>
      <PageHeader title="Bookings" text="Oil changes and installations booked on the website." />
      <Panel>
        <div className="grid gap-3">
          <ListSearch
            action={base}
            label="Search bookings"
            placeholder="Reference, name or mobile"
            value={value('q')}
          />
          <FilterLinks
            label="When"
            items={[
              { href: base, label: 'Coming up', active: !range && !value('q') && !value('day') },
              { href: hrefWith(base, {}, { range: 'today' }), label: 'Today', active: range === 'today' },
              { href: hrefWith(base, {}, { range: 'past' }), label: 'Past', active: range === 'past' },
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
                      {formatDateTime(booking.startsAt)}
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
                      <Tag
                        tone={
                          booking.status === 'CANCELLED' || booking.status === 'NO_SHOW'
                            ? 'bad'
                            : booking.status === 'COMPLETED'
                              ? 'good'
                              : 'info'
                        }
                      >
                        {BOOKING_STATUS[booking.status]}
                      </Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty title="No bookings here" text="Bookings made on the service pages show here." />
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
