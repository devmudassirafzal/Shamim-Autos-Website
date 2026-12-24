import { FileText, Package } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { NoteForm, RefundForm, StatusChanger, TrackingForm } from '@/components/admin/orders/OrderControls';
import { ProofButton } from '@/components/admin/orders/ProofButton';
import { PaymentCheck } from '@/components/admin/PaymentCheck';
import { PageHeader, Panel, Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/admin-format';
import { formatPaisa } from '@/lib/money';
import { stageOf } from '@/lib/order-stages';
import { daysText, isManualPayment, nextStatuses, PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { formatMobile } from '@/lib/phone';
import { getAdminOrder, refundable } from '@/server/admin/orders';
import { requireAdmin } from '@/server/admin/session';
import { eventForStatus, whatsappUpdateLink } from '@/server/order-notify';
import type { OrderAddress } from '@/server/orders';

export const metadata: Metadata = { title: 'Order' };

const PAYMENT_STATE: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' | 'muted' }> = {
  UNPAID: { label: 'Not paid yet', tone: 'muted' },
  PROOF_SUBMITTED: { label: 'Screenshot to check', tone: 'warn' },
  PAID: { label: 'Paid', tone: 'good' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
  REFUNDED: { label: 'Refunded', tone: 'muted' },
};

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 type-small">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

export default async function OrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  const { id } = await params;
  await requireAdmin('orders', `/admin/orders/${id}`);
  const order = await getAdminOrder(id);
  if (!order) notFound();

  const address = order.address as OrderAddress | null;
  const stage = stageOf(order.status).key;
  const next = nextStatuses(order.status, order);
  const event = eventForStatus(order.status) ?? (order.status === 'PENDING' ? 'placed' : null);
  const whatsapp = event ? await whatsappUpdateLink(order.id, event) : null;
  const latest = order.payments[0];
  const payment = PAYMENT_STATE[order.paymentStatus]!;
  const left = refundable(order);
  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <PageHeader
        back={{ href: '/admin/orders', label: 'Orders' }}
        title={order.number}
        text={`Placed ${formatDateTime(order.createdAt)} · ${count} item${count === 1 ? '' : 's'} · ${formatPaisa(order.totalPaisa)}`}
        actions={
          <>
            <Button asChild size="sm" variant="secondary">
              <a href={`/admin/orders-file/${order.id}`} target="_blank" rel="noopener">
                <FileText aria-hidden className="size-4" /> Invoice
              </a>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <a href={`/admin/orders-file/${order.id}?kind=slip`} target="_blank" rel="noopener">
                <Package aria-hidden className="size-4" /> Packing slip
              </a>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel
            title="Status"
            action={
              <Tag tone={stage === 'closed' ? 'bad' : stage === 'delivered' ? 'good' : 'info'}>
                {STATUS_LABEL[order.status]}
              </Tag>
            }
          >
            {order.status === 'PENDING' &&
            isManualPayment(order.paymentMethod) &&
            order.paymentStatus !== 'PAID' ? (
              <p className="text-muted type-small">
                Check the payment below first. Once it is verified you can confirm the order.
              </p>
            ) : null}
            <StatusChanger orderId={order.id} next={next} whatsapp={whatsapp} />
            {order.courier && (
              <dl className="grid gap-2 border-t border-line pt-4">
                <Row label="Courier">{order.courier}</Row>
                <Row label="Tracking">
                  <span className="font-mono">{order.trackingNumber}</span>
                </Row>
                <TrackingForm
                  orderId={order.id}
                  courier={order.courier}
                  trackingNumber={order.trackingNumber ?? ''}
                />
              </dl>
            )}
          </Panel>

          <Panel title="Items">
            <ul className="grid gap-3">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-control border border-line bg-carbon">
                    {item.imageUrl && (
                      <Image src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    {item.variant?.product ? (
                      <Link
                        href={`/admin/products/${item.variant.product.id}`}
                        className="font-medium hover:underline"
                      >
                        {item.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{item.name}</span>
                    )}
                    <span className="block type-mono-label text-muted">
                      {item.variantName ? `${item.variantName} · ` : ''}
                      {item.sku}
                      {item.variant && ` · ${item.variant.stock} in stock`}
                    </span>
                  </div>
                  <div className="text-right tabular-nums type-small">
                    {item.quantity} × {formatPaisa(item.unitPricePaisa)}
                    <span className="block font-medium">
                      {formatPaisa(item.unitPricePaisa * item.quantity)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="grid gap-2 border-t border-line pt-4">
              <Row label="Goods">{formatPaisa(order.subtotalPaisa)}</Row>
              {order.discountPaisa > 0 && (
                <Row label="Discount">
                  −{formatPaisa(order.discountPaisa)}
                  {order.couponCode && <span className="font-mono text-muted"> ({order.couponCode})</span>}
                </Row>
              )}
              {order.deliveryMethod === 'COURIER' && (
                <Row label="Delivery">
                  {order.shippingPaisa ? formatPaisa(order.shippingPaisa) : 'Free'}
                  {order.shippingRate && (
                    <span className="text-muted">
                      {' '}
                      ({order.shippingRate.zone.name}, {order.shippingRate.name})
                    </span>
                  )}
                </Row>
              )}
              {order.codFeePaisa > 0 && <Row label="COD fee">{formatPaisa(order.codFeePaisa)}</Row>}
              <Row label="Total">
                <strong className="type-body">{formatPaisa(order.totalPaisa)}</strong>
              </Row>
              {order.refundedPaisa > 0 && (
                <Row label="Refunded">
                  {formatPaisa(order.refundedPaisa)}
                  {order.refundedAt && (
                    <span className="text-muted"> on {formatDateTime(order.refundedAt)}</span>
                  )}
                </Row>
              )}
            </dl>
          </Panel>

          <Panel title="History">
            <ol className="grid gap-3">
              {order.history.map((entry) => (
                <li key={entry.id} className="grid gap-0.5 border-l-2 border-line pl-3 type-small">
                  <span className="font-medium">{STATUS_LABEL[entry.to]}</span>
                  <span className="type-mono-label text-muted">
                    {formatDateTime(entry.createdAt)} · {entry.actor}
                  </span>
                  {entry.note && <span className="text-muted">{entry.note}</span>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Customer">
            <dl className="grid gap-2">
              <Row label="Name">
                {order.customer ? (
                  <Link
                    href={`/admin/customers/${order.customer.id}`}
                    className="text-accent-ink hover:underline"
                  >
                    {order.contactName}
                  </Link>
                ) : (
                  order.contactName
                )}
                {order.customer && order.customer._count.orders > 1 && (
                  <span className="text-muted"> · {order.customer._count.orders} orders</span>
                )}
              </Row>
              <Row label="Mobile">
                <a href={`tel:${order.contactPhone}`} className="hover:underline">
                  {formatMobile(order.contactPhone)}
                </a>
              </Row>
              {order.contactEmail && <Row label="Email">{order.contactEmail}</Row>}
              {order.customer?.tags.length ? (
                <Row label="Tags">
                  <span className="flex flex-wrap gap-1">
                    {order.customer.tags.map((tag) => (
                      <Tag key={tag}>{tag}</Tag>
                    ))}
                  </span>
                </Row>
              ) : null}
              <Row label="Delivery">
                {order.deliveryMethod === 'PICKUP' ? (
                  'Collects from the shop'
                ) : address ? (
                  <>
                    {address.line1}
                    {address.landmark && <span className="block text-muted">Near {address.landmark}</span>}
                    <span className="block">
                      {[address.city, address.province].filter(Boolean).join(', ')}
                    </span>
                  </>
                ) : (
                  'No address'
                )}
              </Row>
              {order.minDays !== null && order.maxDays !== null && (
                <Row label="Promised">{daysText(order.minDays, order.maxDays)}</Row>
              )}
              {order.customerNote && <Row label="Their note">{order.customerNote}</Row>}
            </dl>
          </Panel>

          <Panel title="Payment" action={<Tag tone={payment.tone}>{payment.label}</Tag>}>
            <dl className="grid gap-2">
              <Row label="Method">{PAYMENT_LABEL[order.paymentMethod]}</Row>
              {latest?.reference && (
                <Row label="Transaction ID">
                  <span className="font-mono">{latest.reference}</span>
                </Row>
              )}
              {latest?.submittedAt && <Row label="Sent">{formatDateTime(latest.submittedAt)}</Row>}
              {latest?.reviewedAt && (
                <Row label="Checked">
                  {formatDateTime(latest.reviewedAt)}
                  {latest.reviewedBy?.name && ` by ${latest.reviewedBy.name}`}
                </Row>
              )}
              {latest?.rejectReason && <Row label="Reason">{latest.rejectReason}</Row>}
            </dl>
            {latest?.proofCloudinaryId && (
              <ProofButton
                orderId={order.id}
                isPdf={latest.proofCloudinaryId.toLowerCase().endsWith('.pdf')}
              />
            )}
            {order.paymentStatus === 'PROOF_SUBMITTED' && order.status === 'PENDING' && (
              <PaymentCheck orderId={order.id} hasProof={false} />
            )}
            {order.payments.length > 1 && (
              <p className="text-muted type-small">
                {order.payments.length - 1} earlier attempt{order.payments.length > 2 ? 's' : ''} rejected.
              </p>
            )}
          </Panel>

          {left > 0 && (
            <Panel title="Refund">
              <RefundForm orderId={order.id} left={left} />
            </Panel>
          )}

          <Panel title="Staff notes">
            <NoteForm orderId={order.id} />
            {order.notes.length > 0 && (
              <ul className="grid gap-3 border-t border-line pt-4">
                {order.notes.map((note) => (
                  <li key={note.id} className="grid gap-1 type-small">
                    <p className="whitespace-pre-wrap">{note.body}</p>
                    <span className="type-mono-label text-muted">
                      {note.author} · {formatDateTime(note.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
