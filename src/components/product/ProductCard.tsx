import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { Rating } from '@/components/ui/rating';
import {
  defaultVariant,
  hasPriceRange,
  lowestPrice,
  type ProductCard as Card,
  productHref,
  stockLabel,
  stockState,
} from '@/lib/product';
import { cn } from '@/lib/utils';
import { QuickAddButton, QuickViewTrigger } from './CardActions';
import { CompareButton } from './CompareButton';
import { FitBadge } from './FitBadge';
import { LinkPending } from './LinkPending';
import { WishlistButton } from './WishlistButton';

type ProductCardProps = {
  card: Card;
  layout?: 'grid' | 'list';
  /** The fit badge is for the customer's own car, not one named in a shared link. */
  ownCar?: boolean;
  /** Loads the picture straight away. Use for the first row only. */
  priority?: boolean;
};

export function ProductCard({ card, layout = 'grid', ownCar = true, priority = false }: ProductCardProps) {
  const variant = defaultVariant(card);
  const cheapest = lowestPrice(card);
  const state = stockState(card.variants);
  const stock = card.variants.reduce((sum, item) => sum + Math.max(item.stock, 0), 0);
  const [front, back] = card.images;
  const isList = layout === 'list';

  return (
    <article
      data-fly-root
      className={cn(
        'group relative isolate flex overflow-hidden rounded-card border border-line bg-surface transition-[border-color,box-shadow,transform] duration-base ease-out-expo focus-within:border-line-strong hover:border-line-strong hover:shadow-card',
        isList ? 'flex-row' : 'flex-col',
      )}
    >
      <div
        className={cn(
          'relative shrink-0 overflow-hidden bg-carbon',
          isList ? 'w-32 self-stretch sm:w-48' : 'aspect-square w-full',
        )}
      >
        {front && (
          <Image
            src={front.url}
            alt={front.alt}
            fill
            priority={priority}
            sizes={
              isList
                ? '(min-width: 640px) 192px, 128px'
                : '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'
            }
            className="object-cover transition-transform duration-slower ease-out-expo group-hover:scale-105"
          />
        )}
        {back && (
          <Image
            src={back.url}
            alt=""
            fill
            sizes={
              isList
                ? '(min-width: 640px) 192px, 128px'
                : '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'
            }
            className="object-cover opacity-0 transition-[opacity,transform] duration-slow ease-out-expo group-hover:scale-105 group-hover:opacity-100 max-lg:hidden"
          />
        )}
        <div className="absolute top-2 left-2 z-10 flex flex-col items-start gap-1.5">
          {card.condition === 'USED' && <Badge status="used" />}
        </div>
        <div className="absolute top-2 right-2 z-10 flex flex-col gap-1.5 [&>button]:size-10">
          <WishlistButton productId={card.id} name={card.name} />
          <CompareButton productId={card.id} name={card.name} />
        </div>
        {!isList && <QuickViewTrigger card={card} ownCar={ownCar} />}
      </div>

      <div className={cn('relative flex grow flex-col gap-2 p-4', !isList && 'pt-3')}>
        <p className="truncate type-mono-label text-muted">
          {card.brand}
          {variant.partNumber && <span className="text-fg/60"> · {variant.partNumber}</span>}
        </p>
        <h3 className="line-clamp-2 min-h-[2lh] font-display leading-snug font-bold">
          <Link
            href={productHref(card.slug)}
            prefetch={false}
            className="after:absolute after:inset-0 after:-z-10 hover:text-accent-ink focus-visible:outline-none group-focus-within:[&:focus-visible]:text-accent-ink"
          >
            {card.name}
            <LinkPending />
          </Link>
        </h3>
        {card.rating && card.rating.count > 0 ? (
          <Rating value={card.rating.average} count={card.rating.count} />
        ) : (
          <p className="text-muted type-small">No reviews yet</p>
        )}
        <div className="flex items-baseline gap-1">
          {hasPriceRange(card) && <span className="text-muted type-small">From</span>}
          <Price amount={cheapest.price} compareAt={cheapest.compareAt} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge status={state}>{stockLabel(state, stock)}</Badge>
          <FitBadge fitment={card.fitment} ownCar={ownCar} />
        </div>
        <div className={cn('mt-auto pt-2', isList && 'flex flex-wrap items-center gap-3')}>
          <QuickAddButton card={card} ownCar={ownCar} compact={!isList} />
        </div>
      </div>
    </article>
  );
}
