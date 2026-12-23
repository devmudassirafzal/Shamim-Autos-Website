'use client';

import { Heart } from 'lucide-react';
import { ProductCard } from '@/components/product/ProductCard';
import { useCards } from '@/components/product/use-cards';
import { useHydrated } from '@/hooks/use-hydrated';
import { useWishlist } from '@/stores/lists';
import { ListEmpty, ListFailed, ListLoading } from './ListStates';

export function WishlistView() {
  const hydrated = useHydrated();
  const ids = useWishlist((state) => state.ids);
  const { cards, failed } = useCards(hydrated ? ids : null);

  if (failed) return <ListFailed />;
  if (!cards) return <ListLoading />;
  if (!cards.length)
    return (
      <ListEmpty
        Icon={Heart}
        title="Nothing saved yet"
        text="Tap the heart on any product to keep it here for later."
      />
    );

  return (
    <div className="grid gap-4">
      <p className="text-muted type-small" aria-live="polite">
        {ids.length} saved {ids.length === 1 ? 'product' : 'products'}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        {cards.map((card) => (
          <li key={card.id} className="grid">
            <ProductCard card={card} />
          </li>
        ))}
      </ul>
    </div>
  );
}
