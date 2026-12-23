'use client';

import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type CartLine, useCart, useCartDrawer } from '@/stores/cart';

/** Puts the same items in the cart. The cart then shows today's prices and stock. */
export function ReorderButton({ lines }: { lines: CartLine[] }) {
  if (!lines.length) return null;
  return (
    <Button
      size="sm"
      onClick={() => {
        const cart = useCart.getState();
        const merged = new Map(cart.lines.map((line) => [line.variantId, line.quantity]));
        for (const { variantId, quantity } of lines)
          merged.set(variantId, Math.max(merged.get(variantId) ?? 0, quantity));
        cart.setLines([...merged].map(([variantId, quantity]) => ({ variantId, quantity })));
        useCartDrawer.getState().setOpen(true);
      }}
    >
      <RotateCw aria-hidden /> Reorder
    </Button>
  );
}
