'use client';

import { useEffect } from 'react';
import { useHydrated } from '@/hooks/use-hydrated';
import { useRecentlyViewed } from '@/stores/lists';
import { CardRail } from '../CardRail';
import { useCards } from '../use-cards';

/** Records this product and shows the others viewed before it. */
export function RecentlyViewed({ productId }: { productId: string }) {
  const hydrated = useHydrated();
  const ids = useRecentlyViewed((state) => state.ids);
  const add = useRecentlyViewed((state) => state.add);
  useEffect(() => add(productId), [add, productId]);

  const others = hydrated ? ids.filter((id) => id !== productId).slice(0, 8) : null;
  const { cards } = useCards(others);
  return <CardRail id="recently-viewed" title="Recently viewed" cards={cards ?? []} />;
}
