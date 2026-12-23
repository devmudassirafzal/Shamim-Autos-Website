'use client';

import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Price } from '@/components/ui/price';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { Rating } from '@/components/ui/rating';
import { defaultVariant, type ProductCard, productHref, stockLabel, stockState } from '@/lib/product';
import { addToCart } from './add-to-cart';
import { FitBadge } from './FitBadge';
import { VariantPicker } from './VariantPicker';

export default function QuickView({
  card,
  ownCar,
  onClose,
}: {
  card: ProductCard;
  ownCar: boolean;
  onClose: () => void;
}) {
  const [variantId, setVariantId] = useState(defaultVariant(card).id);
  const [quantity, setQuantity] = useState(1);
  const variant = card.variants.find((item) => item.id === variantId)!;
  const state = stockState([variant]);
  const image = card.images[0];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        data-fly-root
        title={card.name}
        className="max-w-3xl sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] [&>div:first-child]:sm:col-span-2"
      >
        {image && (
          <div className="relative aspect-square overflow-hidden rounded-card bg-carbon">
            <Image
              src={image.url}
              alt={image.alt}
              fill
              sizes="(min-width: 640px) 320px, 90vw"
              className="object-cover"
            />
          </div>
        )}
        <div className="grid content-start gap-4">
          <p className="type-mono-label text-muted">
            {card.brand}
            {variant.partNumber && ` · ${variant.partNumber}`}
          </p>
          {card.rating && card.rating.count > 0 && (
            <Rating value={card.rating.average} count={card.rating.count} />
          )}
          <Price amount={variant.price} compareAt={variant.compareAt} size="lg" />
          <div className="flex flex-wrap gap-1.5">
            <Badge status={state}>{stockLabel(state, variant.stock)}</Badge>
            <FitBadge fitment={card.fitment} ownCar={ownCar} />
          </div>
          {card.summary && <p className="text-muted type-body">{card.summary}</p>}
          <VariantPicker
            variants={card.variants}
            value={variantId}
            onChange={(id) => {
              setVariantId(id);
              setQuantity(1);
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <QuantityStepper
              value={quantity}
              onChange={setQuantity}
              max={Math.max(variant.stock, 1)}
              disabled={variant.stock <= 0}
            />
            <Button
              disabled={variant.stock <= 0}
              onClick={(event) => addToCart(variant, { quantity, from: event.currentTarget }) && onClose()}
              className="grow"
            >
              {variant.stock <= 0 ? 'Out of stock' : 'Add to cart'}
            </Button>
          </div>
          <Link
            href={productHref(card.slug)}
            className="inline-flex items-center gap-2 font-medium text-accent-ink hover:underline"
          >
            View full details <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
