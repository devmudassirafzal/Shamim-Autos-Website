'use client';

import { CircleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { hasIssues, type Quote } from '@/lib/quote';
import { useCart } from '@/stores/cart';

/** One tap to match the cart to what is really in stock. */
export function FixCart({ quote }: { quote: Quote }) {
  const setLines = useCart((state) => state.setLines);
  if (!hasIssues(quote)) return null;
  return (
    <div role="alert" className="grid gap-3 rounded-card border border-danger-ink/50 bg-surface p-4">
      <p className="flex items-start gap-2 type-small">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-danger-ink" aria-hidden />
        Some items sold out or have less stock than you want.
      </p>
      <Button
        size="sm"
        variant="secondary"
        className="justify-self-start"
        onClick={() =>
          setLines(
            quote.lines
              .filter((line) => line.quantity > 0)
              .map(({ variantId, quantity }) => ({ variantId, quantity })),
          )
        }
      >
        Update my cart
      </Button>
    </div>
  );
}
