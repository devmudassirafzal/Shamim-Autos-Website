import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { statusTone } from '@/components/admin/bookings/BookingCalendar';
import { CustomerDetails } from '@/components/admin/customers/CustomerDetails';
import { PageHeader, Panel, Stat, Tag, TableWrap, tableClasses } from '@/components/admin/ui';
import { WhatsAppButton } from '@/components/ui/button';
import { formatDate, formatDateTime } from '@/lib/admin-format';
import { STAFF_BOOKING_STATUS } from '@/lib/booking-status';
import { formatPaisa } from '@/lib/money';
import { customerWhatsappLink } from '@/lib/order-messages';
import { PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { formatMobile } from '@/lib/phone';
import { QUOTE_STATUS_LABEL, quoteTone } from '@/lib/quote-status';
import { allTags, getCustomer, SUGGESTED_TAGS } from '@/server/admin/customers';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Customer' };

export default async function CustomerPage({ params }: PageProps<'/admin/customers/[id]'>) {
  const { id } = await params;
  await requireAdmin('customers', `/admin/customers/${id}`);
  const [customer, used] = await Promise.all([getCustomer(id), allTags()]);
  if (!customer) notFound();
  const suggestions = [...new Set([...SUGGESTED_TAGS, ...used])];
  const counted = customer.orders.filter((order) => order.status !== 'CANCELLED').length;
  // Average over the orders that count towards "spent": the list is capped, so only when it holds them all.
  const average =
    counted && customer.orderCount <= customer.orders.length ? Math.round(customer.spent / counted) : null;

  return (
    <>
      <PageHeader
        back={{ href: '/admin/customers', label: 'Customers' }}
        title={customer.name}
        text={`Customer since ${formatDate(customer.createdAt)}${customer.userId ? ' · has an account' : ' · no account'}`}
        actions={
          <WhatsAppButton
            href={customerWhatsappLink(customer.phone, `Assalam o Alaikum ${customer.name.split(' ')[0]}, `)}
            size="sm"
          >
            WhatsApp
          </WhatsAppButton>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:mb-6">
        <Stat label="Spent" value={formatPaisa(customer.spent)} />
        <Stat label="Orders" value={String(customer.orderCount)} />
        <Stat label="Average order" value={average === null ? '—' : formatPaisa(average)} />
        <Stat label="Bookings" value={String(customer.bookings.length)} />
      </div>
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Orders">
            {customer.orders.length ? (
              <TableWrap label="Orders">
                <table className={tableClasses.table}>
                  <thead className={tableClasses.head}>
                    <tr>
                      <th>Order</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customer.orders.map((order) => (
                      <tr key={order.id} className={tableClasses.row}>
                        <td>
                          <Link href={`/admin/orders/${order.id}`} className="font-mono hover:underline">
                            {order.number}
                          </Link>
                          <span className="block type-mono-label text-muted">
                            {formatDate(order.createdAt)}
                          </span>
                        </td>
                        <td>{STATUS_LABEL[order.status]}</td>
                        <td className="text-muted">{PAYMENT_LABEL[order.paymentMethod]}</td>
                        <td className="tabular-nums">
                          {formatPaisa(order.totalPaisa)}
                          {order.refundedPaisa > 0 && (
                            <span className="block type-mono-label text-muted">
                              −{formatPaisa(order.refundedPaisa)} refunded
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            ) : (
              <p className="text-muted type-small">No orders yet.</p>
            )}
          </Panel>
          <Panel title="Bookings">
            {customer.bookings.length ? (
              <ul className="grid gap-2">
                {customer.bookings.map((booking) => (
                  <li
                    key={booking.id}
                    className="flex flex-wrap items-center justify-between gap-2 type-small"
                  >
                    <Link href={`/admin/bookings/${booking.id}`} className="hover:underline">
                      {booking.service.name}, {formatDateTime(booking.startsAt)}
                    </Link>
                    <Tag tone={statusTone(booking.status)}>{STAFF_BOOKING_STATUS[booking.status]}</Tag>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted type-small">No bookings yet.</p>
            )}
          </Panel>
          {customer.quoteRequests.length > 0 && (
            <Panel title="Quote requests">
              <ul className="grid gap-2">
                {customer.quoteRequests.map((quote) => (
                  <li key={quote.id} className="flex flex-wrap items-center justify-between gap-2 type-small">
                    <Link href={`/admin/quotes/${quote.id}`} className="font-mono hover:underline">
                      {quote.reference}
                    </Link>
                    <span className="flex items-center gap-2">
                      {quote.quotedPaisa !== null && (
                        <span className="tabular-nums">{formatPaisa(quote.quotedPaisa)}</span>
                      )}
                      <Tag tone={quoteTone(quote.status)}>{QUOTE_STATUS_LABEL[quote.status]}</Tag>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Contact">
            <dl className="grid gap-2 type-small">
              <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
                <dt className="text-muted">Mobile</dt>
                <dd>
                  <a href={`tel:${customer.phone}`} className="hover:underline">
                    {formatMobile(customer.phone)}
                  </a>
                </dd>
              </div>
              {customer.email && (
                <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3">
                  <dt className="text-muted">Email</dt>
                  <dd className="break-words">{customer.email}</dd>
                </div>
              )}
            </dl>
            {customer.addresses.length > 0 && (
              <ul className="grid gap-2 border-t border-line pt-3">
                {customer.addresses.map((address) => (
                  <li key={address.id} className="type-small">
                    {address.label && <span className="font-medium">{address.label}: </span>}
                    {address.line1}, {address.city}
                    {address.isDefault && <span className="text-muted"> (default)</span>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Tags and notes">
            <CustomerDetails
              customerId={customer.id}
              tags={customer.tags}
              notes={customer.notes ?? ''}
              isBlocked={customer.isBlocked}
              suggestions={suggestions}
            />
          </Panel>
          <Panel title="Garage">
            {customer.garage.length ? (
              <ul className="grid gap-2">
                {customer.garage.map((car) => (
                  <li key={car.id} className="type-small">
                    <span className="font-medium">
                      {car.model.make.name} {car.model.name} {car.year}
                    </span>
                    {car.variant && <span className="text-muted"> · {car.variant.name}</span>}
                    {car.registration && (
                      <span className="block font-mono type-mono-label text-muted">{car.registration}</span>
                    )}
                    {car.isPrimary && <span className="type-mono-label text-accent-ink"> Main car</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted type-small">No cars saved. Customers add them in their account.</p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
