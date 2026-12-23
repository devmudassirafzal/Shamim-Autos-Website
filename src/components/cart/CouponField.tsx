'use client';

import { Tag, X } from 'lucide-react';
import { type SubmitEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import type { Quote } from '@/lib/quote';
import { useCart } from '@/stores/cart';

export function CouponField({ quote, pending }: { quote: Quote | null; pending: boolean }) {
  const id = useId();
  const saved = useCart((state) => state.coupon);
  const setCoupon = useCart((state) => state.setCoupon);
  const [text, setText] = useState(saved);
  const applied = saved && quote?.coupon?.code === saved ? quote.coupon : null;

  if (applied)
    return (
      <div className="flex items-center justify-between gap-2 rounded-control border border-line-strong bg-surface py-1 pr-1 pl-4">
        <p className="flex items-center gap-2 type-small" role="status">
          <Tag className="size-4 text-accent-ink" aria-hidden />
          <span>
            <strong className="font-mono">{applied.code}</strong>{' '}
            {applied.freeShipping ? 'gives free delivery' : 'applied'}
          </span>
        </p>
        <button
          type="button"
          aria-label={`Remove code ${applied.code}`}
          onClick={() => {
            setCoupon('');
            setText('');
          }}
          className="grid size-11 place-items-center rounded-control text-muted transition-colors hover:text-fg"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    );

  const error = saved && !pending ? (quote?.couponError ?? undefined) : undefined;
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    // The checkout page is a form too; this must not submit it.
    event.stopPropagation();
    setCoupon(text);
  };
  return (
    <form onSubmit={submit} noValidate>
      <Field label="Discount code" htmlFor={id} error={error}>
        <div className="flex gap-2">
          <Input
            id={id}
            value={text}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={Boolean(error) || undefined}
            aria-describedby={error ? `${id}-note` : undefined}
            onChange={(event) => {
              setText(event.target.value);
              if (saved) setCoupon('');
            }}
            className="uppercase"
          />
          <Button
            type="submit"
            variant="secondary"
            disabled={!text.trim()}
            loading={Boolean(saved) && pending}
          >
            Apply
          </Button>
        </div>
      </Field>
    </form>
  );
}
