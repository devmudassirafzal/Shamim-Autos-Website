import { Download } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { CopyRow } from '@/components/ui/copy-row';
import { whatsappLink } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { daysText, formatDate, PAYMENT_LABEL } from '@/lib/order-status';
import { formatMobile } from '@/lib/phone';
import { productHref } from '@/lib/product';
import { type OrderView, orderAmounts, paymentAccountsFor } from '@/server/order-view';
import { proofProblem } from '@/server/orders';
import { PaymentProof } from './PaymentProof';
import { ReorderButton } from './ReorderButton';
import { Timeline } from './Timeline';

const PAYMENT_STATE = {
  UNPAID: 'Not paid yet',
  PROOF_SUBMITTED: 'Screenshot received, being checked',
  PAID: 'Paid',
  REJECTED: 'We could not match your payment',
  REFUNDED: 'Refunded',
} as const;

const CARD = 'grid gap-4 rounded-card border border-line bg-surface p-5 sm:p-6';

/** One order in full. Shown to the signed-in owner, or to anyone with the private link (`accessKey`). */
export async function OrderDetail({ order, accessKey }: { order: OrderView; accessKey?: string }) {
  const needsProof = proofProblem(order) === null;
  const accounts = needsProof ? await paymentAccountsFor(order.paymentMethod) : [];
  const { address } = order;

  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <p className="type-mono-label text-muted">Order from {formatDate(order.createdAt)}</p>
          <h1 className="font-mono text-2xl font-bold sm:text-4xl">{order.number}</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="secondary" size="sm">
            <a href={`/order/${order.number}/invoice${accessKey ? `?key=${accessKey}` : ''}`} download>
              <Download aria-hidden /> Invoice
            </a>
          </Button>
          <ReorderButton
            lines={order.items.flatMap(({ variantId, quantity }) =>
              variantId ? [{ variantId, quantity }] : [],
            )}
          />
        </div>
      </header>

      {needsProof && (
        <PaymentProof
          number={order.number}
          accessKey={accessKey}
          method={order.paymentMethod}
          total={order.totalPaisa}
          accounts={accounts}
          rejectReason={order.paymentStatus === 'REJECTED' ? (order.payments[0]?.rejectReason ?? '') : null}
        />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-8">
        <section aria-labelledby="progress" className={CARD}>
          <h2 id="progress" className="type-h3">
            Progress
          </h2>
          <Timeline order={order} />
          {order.trackingNumber && (
            <div className="grid gap-2">
              <CopyRow label="Courier" value={order.courier ?? ''} />
              <CopyRow label="Tracking number" value={order.trackingNumber} />
            </div>
          )}
          <WhatsAppButton
            size="sm"
            href={whatsappLink(`Hi Shamim Autos, I have a question about my order ${order.number}.`)}
          >
            Ask about this order
          </WhatsAppButton>
        </section>

        <div className="grid gap-6">
          <section aria-labelledby="items" className={CARD}>
            <h2 id="items" className="type-h3">
              Items
            </h2>
            <ul className="grid gap-4">
              {order.items.map((item) => {
                const product = item.variant?.product;
                const href =
                  product?.status === 'ACTIVE' && !product.deletedAt ? productHref(product.slug) : null;
                return (
                  <li key={item.id} className="flex items-center gap-4">
                    <span className="relative size-16 shrink-0 overflow-hidden rounded-control bg-carbon">
                      {item.imageUrl && (
                        <Image src={item.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                      )}
                    </span>
                    <span className="grid min-w-0 grow gap-0.5">
                      {href ? (
                        <Link href={href} prefetch={false} className="font-medium hover:text-accent-ink">
                          {item.name}
                        </Link>
                      ) : (
                        <span className="font-medium">{item.name}</span>
                      )}
                      <span className="text-muted type-small">
                        {item.variantName && `${item.variantName} · `}
                        {item.quantity} × {formatPaisa(item.unitPricePaisa)}
                      </span>
                    </span>
                    <span className="font-medium whitespace-nowrap tabular-nums">
                      {formatPaisa(item.unitPricePaisa * item.quantity)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <dl className="grid gap-2 border-t border-line pt-4">
              {orderAmounts(order).map(([label, amount]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="tabular-nums">{amount === 0 ? 'Free' : formatPaisa(amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t border-line pt-3 type-h4">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPaisa(order.totalPaisa)}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="details" className={CARD}>
            <h2 id="details" className="type-h3">
              Details
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              <Detail label={address ? 'Deliver to' : 'Store pickup'}>
                <Lines
                  lines={
                    address
                      ? [
                          order.contactName,
                          address.line1,
                          address.landmark && `Near ${address.landmark}`,
                          [address.city, address.province].filter(Boolean).join(', '),
                        ]
                      : [order.contactName, 'We message you when it is ready to collect.']
                  }
                />
              </Detail>
              <Detail label="Contact">
                <Lines lines={[formatMobile(order.contactPhone), order.contactEmail]} />
              </Detail>
              <Detail label="Payment">
                <Lines lines={[PAYMENT_LABEL[order.paymentMethod], PAYMENT_STATE[order.paymentStatus]]} />
              </Detail>
              {order.minDays !== null && order.maxDays !== null && (
                <Detail label="Delivery time">About {daysText(order.minDays, order.maxDays)}</Detail>
              )}
              {order.customerNote && <Detail label="Your notes">{order.customerNote}</Detail>}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}

const Detail = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid min-w-0 content-start gap-1">
    <dt className="type-mono-label text-muted">{label}</dt>
    <dd className="wrap-anywhere type-body">{children}</dd>
  </div>
);

const Lines = ({ lines }: { lines: (string | null | undefined | false)[] }) =>
  lines.filter(Boolean).map((line) => (
    <span key={String(line)} className="block">
      {line}
    </span>
  ));
