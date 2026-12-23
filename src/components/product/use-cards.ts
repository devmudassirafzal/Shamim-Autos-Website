'use client';

import { useEffect, useState } from 'react';
import type { ProductCard } from '@/lib/product';

/** Loads cards for ids kept in the browser. `cards` is null until the first answer. */
export function useCards(ids: string[] | null) {
  // Keeps the last answer while a new one loads, so the list does not flash.
  const [loaded, setLoaded] = useState<ProductCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = ids?.join(',') ?? null;

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    fetch(`/api/products?ids=${key}`, { signal: controller.signal })
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(String(response.status))),
      )
      .then((data: { cards: ProductCard[] }) => {
        setLoaded(data.cards);
        setFailed(false);
      })
      .catch((error: unknown) => {
        if ((error as Error).name !== 'AbortError') setFailed(true);
      });
    return () => controller.abort();
  }, [key]);

  const cards = key === null ? null : key === '' ? [] : loaded;
  return { cards, failed };
}
