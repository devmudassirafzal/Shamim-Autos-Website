'use client';

import { useRouter } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';
import { filterHref, type ShopFilters } from '@/lib/shop-filters';

export type FilterNavProps = {
  filters: ShopFilters;
  /** Path the filters apply to: /shop, /shop/decoration/lighting or /search. */
  basePath: string;
  search: boolean;
};

/**
 * Changes filters by changing the URL, so every view can be shared and the back
 * button works. Controls show the new value at once while the results load.
 */
export function useFilterNav({ filters, basePath, search }: FilterNavProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(filters);

  const apply = (patch: Partial<ShopFilters>) => {
    const href = filterHref(basePath, current, patch, { search });
    startTransition(() => {
      setCurrent({ ...current, page: 1, ...patch });
      router.push(href, { scroll: false });
    });
  };

  const hrefFor = (patch: Partial<ShopFilters>) => filterHref(basePath, current, patch, { search });

  return { filters: current, apply, hrefFor, pending };
}
