'use client';

import { RadioGroup as Primitive } from 'radix-ui';
import type { CardVariant } from '@/lib/product';
import { cn } from '@/lib/utils';

/** Options such as colour, as pills. Out-of-stock options stay visible but cannot be chosen. */
export function VariantPicker({
  variants,
  value,
  onChange,
}: {
  variants: CardVariant[];
  value: string;
  onChange: (id: string) => void;
}) {
  if (variants.length < 2) return null;
  return (
    <div className="grid gap-2">
      <p id="variant-label" className="type-mono-label text-muted">
        Option: <span className="text-fg">{variants.find((variant) => variant.id === value)?.name}</span>
      </p>
      <Primitive.Root
        aria-labelledby="variant-label"
        value={value}
        onValueChange={onChange}
        className="flex flex-wrap gap-2"
      >
        {variants.map((variant) => (
          <Primitive.Item
            key={variant.id}
            value={variant.id}
            disabled={variant.stock <= 0}
            className={cn(
              'h-11 rounded-pill border border-control px-4 font-medium transition-[border-color,box-shadow,color] duration-fast type-small hover:border-fg',
              'data-[state=checked]:border-neon data-[state=checked]:text-accent-ink data-[state=checked]:shadow-glow-sm',
              'disabled:cursor-not-allowed disabled:line-through disabled:opacity-45',
            )}
          >
            {variant.name}
            {variant.stock <= 0 && <span className="sr-only"> (out of stock)</span>}
          </Primitive.Item>
        ))}
      </Primitive.Root>
    </div>
  );
}
