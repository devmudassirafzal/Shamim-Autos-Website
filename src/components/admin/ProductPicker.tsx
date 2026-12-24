'use client';

import { Search, X } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { controlClasses, Field, Input } from '@/components/ui/field';
import { cn } from '@/lib/utils';

export type PickableProduct = { id: string; name: string; sku: string };

/** Chooses products by name or SKU from a list loaded with the page. */
export function ProductPicker({
  label,
  hint = 'Search by name or SKU, then tap to add.',
  products,
  value,
  onChange,
  max = 500,
}: {
  label: string;
  hint?: string;
  products: PickableProduct[];
  value: string[];
  onChange: (ids: string[]) => void;
  max?: number;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const byId = useMemo(() => new Map(products.map((item) => [item.id, item])), [products]);
  const matches = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return products
      .filter((item) => words.every((word) => `${item.name} ${item.sku}`.toLowerCase().includes(word)))
      .slice(0, 12);
  }, [query, products]);
  const full = value.length >= max;

  return (
    <Field label={label} htmlFor={id} hint={full ? `Up to ${max}.` : hint}>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={`Chosen: ${label}`}>
          {value.map((productId) => {
            const name = byId.get(productId)?.name ?? 'Removed product';
            return (
              <li
                key={productId}
                className="inline-flex h-8 max-w-full items-center gap-1 rounded-pill border border-line-strong pr-1 pl-3 type-small"
              >
                <span className="truncate">{name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-graphite"
                  onClick={() => onChange(value.filter((item) => item !== productId))}
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        />
        <Input
          id={id}
          type="search"
          className="h-10 pl-9"
          value={query}
          disabled={full}
          placeholder="Product name or SKU"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {matches.length > 0 && (
        <ul className={cn(controlClasses, 'grid max-h-64 overflow-y-auto p-1')}>
          {matches.map((item) => {
            const chosen = value.includes(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={chosen || full}
                  onClick={() => {
                    onChange([...value, item.id]);
                    setQuery('');
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left type-small hover:bg-graphite disabled:opacity-45"
                >
                  <span className="truncate">{item.name}</span>
                  <span className="shrink-0 font-mono type-mono-label text-muted">
                    {chosen ? 'Added' : item.sku}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Field>
  );
}
