'use client';

import { Eye, Plus, ShoppingCart } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { defaultVariant, type ProductCard } from '@/lib/product';
import { addToCart } from './add-to-cart';

const QuickView = dynamic(() => import('./QuickView'), { ssr: false });

type Props = { card: ProductCard; ownCar: boolean };

/** Quick view on the picture, shown on hover and keyboard focus. */
export function QuickViewTrigger({ card, ownCar }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute inset-x-3 bottom-3 z-10 flex h-10 translate-y-2 items-center justify-center gap-2 rounded-pill bg-void/85 font-display text-sm font-bold text-white opacity-0 backdrop-blur transition-[opacity,transform] duration-base ease-out-expo group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 max-lg:hidden"
      >
        <Eye className="size-4" aria-hidden /> Quick view<span className="sr-only">: {card.name}</span>
      </button>
      {open && <QuickView card={card} ownCar={ownCar} onClose={() => setOpen(false)} />}
    </>
  );
}

/** One tap for single-option products; products with options open quick view to choose. */
export function QuickAddButton({ card, ownCar, compact = false }: Props & { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const variant = defaultVariant(card);
  const hasOptions = card.variants.length > 1;
  const soldOut = card.variants.every((item) => item.stock <= 0);

  return (
    <>
      <Button
        size="sm"
        variant={soldOut ? 'secondary' : 'primary'}
        disabled={soldOut}
        className={compact ? 'w-full' : undefined}
        onClick={(event) => (hasOptions ? setOpen(true) : addToCart(variant, { from: event.currentTarget }))}
      >
        {hasOptions ? <Plus aria-hidden /> : <ShoppingCart aria-hidden />}
        {soldOut ? 'Out of stock' : hasOptions ? 'Choose option' : 'Add to cart'}
        <span className="sr-only">: {card.name}</span>
      </Button>
      {open && <QuickView card={card} ownCar={ownCar} onClose={() => setOpen(false)} />}
    </>
  );
}
