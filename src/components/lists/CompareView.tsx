'use client';

import { GitCompareArrows, X } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { FitBadge } from '@/components/product/FitBadge';
import { QuickAddButton } from '@/components/product/CardActions';
import { useCards } from '@/components/product/use-cards';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { Rating } from '@/components/ui/rating';
import { useHydrated } from '@/hooks/use-hydrated';
import { lowestPrice, type ProductCard, productHref, stockLabel, stockState } from '@/lib/product';
import { useCompare } from '@/stores/lists';
import { ListEmpty, ListFailed, ListLoading } from './ListStates';

type Row = { label: string; cell: (card: ProductCard) => React.ReactNode };

const BASE_ROWS: Row[] = [
  {
    label: 'Price',
    cell: (card) => <Price amount={lowestPrice(card).price} compareAt={lowestPrice(card).compareAt} />,
  },
  { label: 'Brand', cell: (card) => card.brand ?? '–' },
  {
    label: 'Part number',
    cell: (card) => (
      <span className="font-mono">
        {card.variants.find((variant) => variant.partNumber)?.partNumber ?? '–'}
      </span>
    ),
  },
  { label: 'Condition', cell: (card) => (card.condition === 'USED' ? 'Used / reconditioned' : 'New') },
  {
    label: 'Stock',
    cell: (card) => {
      const state = stockState(card.variants);
      const stock = card.variants.reduce((sum, variant) => sum + Math.max(variant.stock, 0), 0);
      return <Badge status={state}>{stockLabel(state, stock)}</Badge>;
    },
  },
  {
    label: 'Rating',
    cell: (card) =>
      card.rating?.count ? (
        <Rating value={card.rating.average} count={card.rating.count} />
      ) : (
        'No reviews yet'
      ),
  },
  {
    label: 'Fits your car',
    cell: (card) => (card.fitment ? <FitBadge fitment={card.fitment} /> : 'Add your car to check'),
  },
];

export function CompareView() {
  const hydrated = useHydrated();
  const ids = useCompare((state) => state.ids);
  const toggle = useCompare((state) => state.toggle);
  const clear = useCompare((state) => state.clear);
  const { cards, failed } = useCards(hydrated ? ids : null);

  if (failed) return <ListFailed />;
  if (!cards) return <ListLoading />;
  if (!cards.length)
    return (
      <ListEmpty
        Icon={GitCompareArrows}
        title="Nothing to compare yet"
        text="Tap the compare button on up to four products, then come back here to see them side by side."
      />
    );

  // Every specification any of the products has, in the order first seen.
  const specNames = [...new Set(cards.flatMap((card) => card.specs.map((spec) => spec.name)))];
  const rows: Row[] = [
    ...BASE_ROWS,
    ...specNames.map((name) => ({
      label: name,
      cell: (card: ProductCard) => card.specs.find((spec) => spec.name === name)?.value ?? '–',
    })),
  ];

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted type-small" aria-live="polite">
          Comparing {cards.length} of 4
        </p>
        <button
          type="button"
          onClick={clear}
          className="py-2 font-medium text-accent-ink type-small hover:underline"
        >
          Clear all
        </button>
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label="Comparison table"
        className="overflow-x-auto rounded-card border border-line focus-visible:shadow-glow-md focus-visible:outline-none"
      >
        <table
          className="w-full table-fixed border-collapse text-left type-small"
          style={{ minWidth: `${9 + cards.length * 13}rem` }}
        >
          <caption className="sr-only">Products compared side by side</caption>
          <colgroup>
            <col className="w-36 sm:w-44" />
            {cards.map((card) => (
              <col key={card.id} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-line align-top">
              <td className="sticky left-0 z-10 bg-bg" />
              {cards.map((card) => (
                <th key={card.id} scope="col" className="p-4 font-normal">
                  <div className="grid gap-3">
                    <div className="relative aspect-square overflow-hidden rounded-control bg-carbon">
                      {card.images[0] && (
                        <Image
                          src={card.images[0].url}
                          alt={card.images[0].alt}
                          fill
                          sizes="200px"
                          className="object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => toggle(card.id)}
                        aria-label={`Remove ${card.name} from compare`}
                        className="absolute top-2 right-2 grid size-10 place-items-center rounded-pill bg-void/80 text-white backdrop-blur hover:text-neon"
                      >
                        <X className="size-4" aria-hidden />
                      </button>
                    </div>
                    <Link
                      prefetch={false}
                      href={productHref(card.slug)}
                      className="line-clamp-2 font-display font-bold hover:text-accent-ink"
                    >
                      {card.name}
                    </Link>
                    <QuickAddButton card={card} ownCar compact />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-line last:border-0 odd:bg-surface/60">
                <th scope="row" className="sticky left-0 z-10 bg-bg p-4 font-normal text-muted">
                  {row.label}
                </th>
                {cards.map((card) => (
                  <td key={card.id} className="p-4 align-top">
                    {row.cell(card)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
