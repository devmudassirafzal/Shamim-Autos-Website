import type { ProductCard as Card } from '@/lib/product';
import { ProductCard } from './ProductCard';

/** A row of cards that scrolls sideways on phones and wraps into a grid on larger screens. */
export function CardRail({ title, cards, id }: { title: string; cards: Card[]; id: string }) {
  if (!cards.length) return null;
  return (
    <section aria-labelledby={id} className="grid gap-6">
      <h2 id={id} className="type-h2">
        {title}
      </h2>
      <ul className="-mx-4 flex snap-x [scrollbar-width:thin] gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.id} className="grid w-[70vw] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none">
            <ProductCard card={card} />
          </li>
        ))}
      </ul>
    </section>
  );
}
