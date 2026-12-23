'use client';

import { Search } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useId, useState } from 'react';
import { findProductsAction } from '@/actions/admin-products';
import { controlClasses } from '@/components/ui/field';
import { cn } from '@/lib/utils';

export type FoundProduct = { id: string; name: string; image: string | null; sku: string; fits: string };

/** Type to find a product; picking one calls `onPick`. Used for related products and copying cars. */
export function ProductSearch({
  label,
  exceptId,
  excludeIds = [],
  onPick,
  showFits = false,
}: {
  label: string;
  exceptId?: string;
  excludeIds?: string[];
  onPick: (product: FoundProduct) => void;
  showFits?: boolean;
}) {
  const id = useId();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<FoundProduct[]>([]);
  const [busy, setBusy] = useState(false);

  const searching = q.trim().length >= 2;
  useEffect(() => {
    if (!searching) return;
    let live = true;
    const timer = setTimeout(async () => {
      setBusy(true);
      const result = await findProductsAction(q, exceptId);
      if (live) {
        setFound(result.ok ? result.products : []);
        setBusy(false);
      }
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, exceptId, searching]);

  const shown = searching ? found.filter((product) => !excludeIds.includes(product.id)) : [];

  return (
    <div className="relative grid gap-2">
      <label htmlFor={id} className="font-medium type-small">
        {label}
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        />
        <input
          id={id}
          type="search"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          placeholder="Name or SKU"
          autoComplete="off"
          aria-controls={`${id}-list`}
          className={cn(controlClasses, 'h-10 pr-3 pl-9 type-small')}
        />
      </div>
      <ul
        id={`${id}-list`}
        aria-live="polite"
        aria-busy={busy || undefined}
        className={cn('grid gap-1', !q && 'hidden')}
      >
        {q.trim().length >= 2 && !busy && !shown.length && (
          <li className="px-2 text-muted type-small">No products found.</li>
        )}
        {shown.map((product) => (
          <li key={product.id}>
            <button
              type="button"
              onClick={() => {
                onPick(product);
                setQ('');
              }}
              className="flex w-full items-center gap-3 rounded-control p-2 text-left type-small hover:bg-hover focus-visible:bg-hover"
            >
              {product.image ? (
                <Image
                  src={product.image}
                  alt=""
                  width={36}
                  height={36}
                  className="size-9 rounded-control bg-raised object-contain"
                />
              ) : (
                <span className="size-9 rounded-control bg-raised" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate">{product.name}</span>
                <span className="block font-mono type-mono-label text-muted">
                  {product.sku}
                  {showFits && ` · fits ${product.fits}`}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
