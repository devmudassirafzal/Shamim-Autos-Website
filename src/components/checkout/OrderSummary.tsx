'use client';

import { ChevronDown } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { CouponField } from '@/components/cart/CouponField';
import { FixCart } from '@/components/cart/FixCart';
import { FreeDeliveryBar, Totals } from '@/components/cart/Totals';
import { formatPaisa } from '@/lib/money';
import type { Quote } from '@/lib/quote';
import { cn } from '@/lib/utils';

/** Folded away on phones, so the form comes first. Always open on desktop. */
export function OrderSummary({
  quote,
  pending,
  city,
}: {
  quote: Quote;
  pending: boolean;
  city?: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section
      aria-label="Order summary"
      className="grid gap-4 rounded-card border border-line bg-raised p-4 sm:p-6 lg:sticky lg:top-[calc(var(--header-height)+24px)] lg:col-start-2 lg:row-start-1"
    >
      <h2 className="type-h3 max-lg:hidden">Your order</h2>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="order-summary"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 items-center justify-between gap-3 text-left lg:hidden"
      >
        <span className="flex items-center gap-2 font-medium">
          <ChevronDown
            className={cn('size-5 transition-transform duration-base', open && 'rotate-180')}
            aria-hidden
          />
          {open ? 'Hide' : 'Show'} your order
        </span>
        <span className="tabular-nums type-h4">{formatPaisa(quote.total)}</span>
      </button>
      <FixCart quote={quote} />
      <div id="order-summary" className={cn('grid gap-5', !open && 'max-lg:hidden')}>
        <ul
          className="grid max-h-80 gap-4 overflow-y-auto"
          tabIndex={quote.lines.length > 4 ? 0 : undefined}
          aria-label="Items"
        >
          {quote.lines.map((line) => (
            <li key={line.variantId} className="flex items-center gap-3">
              <span className="relative size-14 shrink-0">
                <span className="absolute inset-0 overflow-hidden rounded-control bg-carbon">
                  {line.image && (
                    <Image src={line.image.url} alt="" fill sizes="56px" className="object-cover" />
                  )}
                </span>
              </span>
              <span className="grid min-w-0 grow type-small">
                <span className="line-clamp-2 font-medium">{line.name}</span>
                <span className={line.issue ? 'text-danger-ink' : 'text-muted'}>
                  {line.issue === 'sold-out' ? 'Sold out' : `Qty ${line.quantity}`}
                  {line.variantName && ` · ${line.variantName}`}
                </span>
              </span>
              <span className="font-medium whitespace-nowrap tabular-nums type-small">
                {formatPaisa(line.unitPrice * line.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <Link href="/cart" className="w-fit font-medium text-accent-ink type-small hover:underline">
          Change items
        </Link>
        <CouponField quote={quote} pending={pending} />
        <FreeDeliveryBar quote={quote} />
        <Totals quote={quote} city={city} pending={pending} />
      </div>
    </section>
  );
}
