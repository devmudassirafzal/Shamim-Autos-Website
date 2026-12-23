'use client';

import { CircleAlert, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Skeleton } from '@/components/ui/states';
import { formatPaisa } from '@/lib/money';
import { productHref } from '@/lib/product';
import type { Quote } from '@/lib/quote';
import { toast } from '@/lib/toast';
import { useCart } from '@/stores/cart';

/** Takes a line out and offers to put it back in the same place. */
function removeWithUndo(variantId: string, name: string) {
  const before = useCart.getState().lines;
  useCart.getState().setQuantity(variantId, 0);
  toast.success('Removed from cart', {
    description: name,
    action: {
      label: 'Undo',
      onClick: () => {
        const { lines, setLines } = useCart.getState();
        if (lines.some((line) => line.variantId === variantId)) return;
        const index = before.findIndex((line) => line.variantId === variantId);
        setLines([...lines.slice(0, index), before[index]!, ...lines.slice(index)]);
      },
    },
  });
}

export function CartLines({ quote, onNavigate }: { quote: Quote | null; onNavigate?: () => void }) {
  const lines = useCart((state) => state.lines);
  const setQuantity = useCart((state) => state.setQuantity);

  return (
    <ul className="grid">
      {lines.map(({ variantId, quantity }) => {
        const item = quote?.lines.find((line) => line.variantId === variantId);
        const gone = quote?.missing.includes(variantId);
        if (gone)
          return (
            <li
              key={variantId}
              className="flex items-center justify-between gap-4 border-b border-line py-4 last:border-0"
            >
              <p className="flex items-start gap-2 text-danger-ink type-small">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> One item is no longer sold.
              </p>
              <RemoveButton
                name="the item that is no longer sold"
                onClick={() => setQuantity(variantId, 0)}
              />
            </li>
          );
        if (!item)
          return (
            <li key={variantId} className="border-b border-line py-4 last:border-0">
              <Skeleton className="h-24" />
            </li>
          );

        const label = item.variantName ? `${item.name}, ${item.variantName}` : item.name;
        return (
          <li
            key={variantId}
            className="grid grid-cols-[80px_minmax(0,1fr)] gap-4 border-b border-line py-4 last:border-0"
          >
            <div className="relative aspect-square overflow-hidden rounded-control bg-carbon">
              {item.image && <Image src={item.image.url} alt="" fill sizes="80px" className="object-cover" />}
            </div>
            <div className="grid gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="grid gap-0.5">
                  <Link
                    href={productHref(item.slug)}
                    prefetch={false}
                    onClick={onNavigate}
                    className="font-display leading-snug font-bold hover:text-accent-ink"
                  >
                    {item.name}
                  </Link>
                  <p className="text-muted type-small">
                    {item.variantName && `${item.variantName} · `}
                    {formatPaisa(item.unitPrice)} each
                  </p>
                </div>
                <RemoveButton name={label} onClick={() => removeWithUndo(variantId, label)} />
              </div>
              {item.issue && (
                <p className="flex items-start gap-2 text-danger-ink type-small">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {item.issue === 'sold-out'
                    ? 'Sold out. Remove it to continue.'
                    : `Only ${item.stock} left in stock.`}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <QuantityStepper
                  label={`Quantity of ${label}`}
                  value={quantity}
                  max={Math.max(item.stock, 1)}
                  disabled={item.stock <= 0}
                  onChange={(next) => setQuantity(variantId, next)}
                />
                <p className="font-display text-lg font-bold tabular-nums">
                  {formatPaisa(item.unitPrice * Math.min(quantity, item.stock))}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const RemoveButton = ({ name, onClick }: { name: string; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={`Remove ${name}`}
    className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-pill text-muted transition-colors hover:bg-hover hover:text-danger-ink"
  >
    <Trash2 className="size-5" aria-hidden />
  </button>
);
