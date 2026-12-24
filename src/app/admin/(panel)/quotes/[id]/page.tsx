import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { quoteBookingAction } from '@/actions/admin-quotes';
import { WalkInForm } from '@/components/admin/bookings/WalkInForm';
import {
  QuoteNote,
  QuoteOrderForm,
  QuotePhotos,
  QuoteReplyForm,
  QuoteStatusButtons,
} from '@/components/admin/quotes/QuoteControls';
import { PageHeader, Panel, Tag } from '@/components/admin/ui';
import { formatDate, formatDateTime } from '@/lib/admin-format';
import { can } from '@/lib/admin-roles';
import { rupeesInput } from '@/lib/money';
import { formatMobile } from '@/lib/phone';
import { QUOTE_STATUS_LABEL, quoteTone } from '@/lib/quote-status';
import { pakistanDay } from '@/lib/slots';
import { bookableServices } from '@/server/admin/bookings';
import { getQuote, quoteWhatsapp } from '@/server/admin/quotes';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Quote request' };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 type-small">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

export default async function QuotePage({ params }: PageProps<'/admin/quotes/[id]'>) {
  const { id } = await params;
  const admin = await requireAdmin('bookings', `/admin/quotes/${id}`);
  const quote = await getQuote(id);
  if (!quote) notFound();
  const [whatsapp, services] = await Promise.all([quoteWhatsapp(quote), bookableServices()]);
  const active = services.filter((service) => service.isActive);
  const preferredService =
    active.find((service) => service.id === quote.service?.id) ??
    active.find((service) => service.slug === 'decoration');

  return (
    <>
      <PageHeader
        back={{ href: '/admin/quotes', label: 'Quote requests' }}
        title={quote.reference}
        text={`${quote.service?.name ?? 'General request'} · sent ${formatDateTime(quote.createdAt)}`}
      />
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel
            title="What they need"
            action={<Tag tone={quoteTone(quote.status)}>{QUOTE_STATUS_LABEL[quote.status]}</Tag>}
          >
            <p className="whitespace-pre-wrap type-body">{quote.description}</p>
            <dl className="grid gap-2">
              {quote.measurements && <Row label="Measurements">{quote.measurements}</Row>}
              {quote.vehicle && <Row label="Car">{quote.vehicle}</Row>}
              {quote.preferredDate && <Row label="Drop-off">{formatDate(quote.preferredDate)}</Row>}
            </dl>
            {quote.images.length > 0 ? (
              <QuotePhotos ids={quote.images.map((image) => image.id)} />
            ) : (
              <p className="text-muted type-small">No photos were sent.</p>
            )}
          </Panel>

          <Panel title="Reply with a price">
            <QuoteReplyForm
              quoteId={quote.id}
              price={rupeesInput(quote.quotedPaisa)}
              message={quote.replyMessage ?? ''}
              whatsapp={whatsapp}
              hasEmail={Boolean(quote.contactEmail)}
            />
            {quote.repliedAt && (
              <p className="text-muted type-small">Last sent {formatDateTime(quote.repliedAt)}.</p>
            )}
          </Panel>

          {quote.booking || quote.order ? (
            <Panel title="Next step">
              <dl className="grid gap-2">
                {quote.booking && (
                  <Row label="Booking">
                    <Link
                      href={`/admin/bookings/${quote.booking.id}`}
                      className="text-accent-ink hover:underline"
                    >
                      {quote.booking.reference}
                    </Link>
                  </Row>
                )}
                {quote.order && (
                  <Row label="Order">
                    <Link
                      href={`/admin/orders/${quote.order.id}`}
                      className="text-accent-ink hover:underline"
                    >
                      {quote.order.number}
                    </Link>
                  </Row>
                )}
              </dl>
            </Panel>
          ) : (
            <>
              {preferredService && (
                <Panel title="Book the job in">
                  <p className="text-muted type-small">
                    For work done at the workshop. The booking is linked to this request and the request is
                    marked accepted.
                  </p>
                  <WalkInForm
                    services={active.map(({ id: serviceId, name, packages }) => ({
                      id: serviceId,
                      name,
                      packages,
                    }))}
                    today={pakistanDay(new Date())}
                    initial={{
                      serviceId: preferredService.id,
                      name: quote.contactName,
                      phone: quote.contactPhone,
                      email: quote.contactEmail ?? '',
                      vehicle: quote.vehicle ?? '',
                      notes: quote.description.slice(0, 500),
                      staffNote: `From quote ${quote.reference}`,
                    }}
                    action={quoteBookingAction.bind(null, quote.id)}
                    submitLabel="Book it in"
                  />
                </Panel>
              )}
              {can(admin.role, 'orders') && (
                <Panel title="Or make it an order">
                  <p className="text-muted type-small">
                    For a part made to order and collected or sent by courier. It is paid and tracked like any
                    other order.
                  </p>
                  <QuoteOrderForm
                    quoteId={quote.id}
                    itemName={`${quote.service?.name ?? 'Custom work'}: ${quote.description.slice(0, 60)}`.slice(
                      0,
                      120,
                    )}
                    price={rupeesInput(quote.quotedPaisa)}
                  />
                </Panel>
              )}
            </>
          )}
        </div>

        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Customer">
            <dl className="grid gap-2">
              <Row label="Name">
                {quote.customer ? (
                  <Link
                    href={`/admin/customers/${quote.customer.id}`}
                    className="text-accent-ink hover:underline"
                  >
                    {quote.contactName}
                  </Link>
                ) : (
                  quote.contactName
                )}
              </Row>
              <Row label="Mobile">
                <a href={`tel:${quote.contactPhone}`} className="hover:underline">
                  {formatMobile(quote.contactPhone)}
                </a>
              </Row>
              {quote.contactEmail && <Row label="Email">{quote.contactEmail}</Row>}
              {quote.customer?.tags.length ? (
                <Row label="Tags">
                  <span className="flex flex-wrap gap-1">
                    {quote.customer.tags.map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </span>
                </Row>
              ) : null}
            </dl>
          </Panel>
          <Panel title="Status">
            <QuoteStatusButtons quoteId={quote.id} status={quote.status} />
          </Panel>
          <Panel title="Notes">
            <QuoteNote quoteId={quote.id} note={quote.staffNote ?? ''} />
          </Panel>
        </div>
      </div>
    </>
  );
}
