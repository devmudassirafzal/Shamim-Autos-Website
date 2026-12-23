import { Truck } from 'lucide-react';
import { formatPaisa } from '@/lib/money';
import { daysText } from '@/lib/order-status';
import type { Quote } from '@/lib/quote';
import { cn } from '@/lib/utils';

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div
    className={cn(
      'flex items-baseline justify-between gap-4',
      strong ? 'border-t border-line pt-3 type-h4' : 'type-body',
    )}
  >
    <dt className={strong ? undefined : 'text-muted'}>{label}</dt>
    <dd className="tabular-nums transition-opacity duration-base group-aria-busy/totals:opacity-60">
      {value}
    </dd>
  </div>
);

/** Subtotal to total. `pending` dims the amounts, not the grey labels: those would become too faint to read. */
export function Totals({ quote, city, pending }: { quote: Quote; city?: string | null; pending?: boolean }) {
  const { shipping } = quote;
  const delivery =
    quote.delivery === 'PICKUP'
      ? 'Free'
      : !shipping
        ? 'Ask us'
        : shipping.price === 0
          ? 'Free'
          : formatPaisa(shipping.price);
  return (
    <div className="group/totals grid gap-3" aria-busy={pending || undefined}>
      <dl className="grid gap-2">
        <Row label="Subtotal" value={formatPaisa(quote.subtotal)} />
        {quote.discount > 0 && (
          <Row label={`Discount (${quote.coupon?.code})`} value={formatPaisa(-quote.discount)} />
        )}
        <Row
          label={
            quote.delivery === 'PICKUP'
              ? 'Store pickup'
              : city
                ? `Delivery to ${city}`
                : 'Delivery (estimate)'
          }
          value={delivery}
        />
        {quote.codFee > 0 && <Row label="Cash on Delivery fee" value={formatPaisa(quote.codFee)} />}
        <Row label="Total" value={formatPaisa(quote.total)} strong />
      </dl>
      {shipping && (
        <p className="flex items-center gap-2 text-muted type-small">
          <Truck className="size-4 shrink-0 text-accent-ink" aria-hidden />
          Arrives in about {daysText(shipping.minDays, shipping.maxDays)}
        </p>
      )}
    </div>
  );
}

/** "Add Rs 1,200 more for free delivery", with a bar that fills up. */
export function FreeDeliveryBar({ quote }: { quote: Quote }) {
  const { shipping } = quote;
  if (!shipping || shipping.freeAbove === null || shipping.missingForFree === null) return null;
  const done = shipping.missingForFree === 0;
  const share = done ? 1 : Math.max(0, 1 - shipping.missingForFree / shipping.freeAbove);
  return (
    <div className="grid gap-2 rounded-card border border-line bg-surface p-4">
      <p className="type-small" aria-live="polite">
        {done ? (
          <strong className="text-accent-ink">You have free delivery</strong>
        ) : (
          <>
            Add <strong className="tabular-nums">{formatPaisa(shipping.missingForFree)}</strong> more for free
            delivery
          </>
        )}
      </p>
      <div className="h-1.5 overflow-hidden rounded-pill bg-control/40" aria-hidden>
        <div
          className="h-full origin-left rounded-pill bg-neon transition-transform duration-slower ease-out-expo"
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
    </div>
  );
}
