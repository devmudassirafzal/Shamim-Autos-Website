'use client';

import { flyToCart } from '@/lib/fly-to-cart';
import type { CardVariant } from '@/lib/product';
import { toast } from '@/lib/toast';
import { useCart, useCartDrawer } from '@/stores/cart';

type AddOptions = {
  quantity?: number;
  /** The button that was pressed. The picture next to it flies to the cart. */
  from?: Element | null;
};

/** Adds to the cart, never more than the stock, then opens the cart drawer. Returns false when nothing was added. */
export function addToCart(variant: CardVariant, { quantity = 1, from }: AddOptions = {}): boolean {
  if (variant.stock <= 0) {
    toast.error('Out of stock', { description: 'Ask us on WhatsApp when it will be back.' });
    return false;
  }
  const { lines, addItem } = useCart.getState();
  const before = lines.find((line) => line.variantId === variant.id)?.quantity ?? 0;
  const after = addItem(variant.id, quantity, variant.stock);
  if (after === before) {
    toast.error(`You already have all ${variant.stock} we have in stock`);
    return false;
  }
  if (after - before < quantity) toast.success(`Added ${after - before}, all we have in stock`);
  void flyToCart(from).then(() => useCartDrawer.getState().setOpen(true));
  return true;
}
