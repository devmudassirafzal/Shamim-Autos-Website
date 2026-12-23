'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Dialog, SheetContent } from '@/components/ui/dialog';
import { cartCount, useCart } from '@/stores/cart';
import { CartFailed } from './CartFailed';
import { CartLines } from './CartLines';
import { FixCart } from './FixCart';
import { FreeDeliveryBar, Totals } from './Totals';
import { useCartQuote } from './use-cart-quote';

export default function CartDrawerPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { quote, pending, failed, retry, isEmpty, city, checking, goToCheckout } = useCartQuote();
  const count = useCart(cartCount);
  const close = () => onOpenChange(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent
        title={count ? `Your cart (${count})` : 'Your cart'}
        className="gap-4"
        // The "Undo" message sits outside the drawer. Tapping it must not close the drawer.
        onInteractOutside={(event) => {
          if ((event.target as Element).closest('[data-sonner-toaster]')) event.preventDefault();
        }}
      >
        {isEmpty ? (
          <div className="grid grow place-content-center justify-items-center gap-4 text-center">
            <ShoppingCart className="size-10 text-muted" aria-hidden />
            <p className="text-muted type-body">Your cart is empty.</p>
            <Button onClick={close} asChild>
              <Link href="/shop">Browse the shop</Link>
            </Button>
          </div>
        ) : (
          <>
            {quote && <FreeDeliveryBar quote={quote} />}
            {failed && !quote && <CartFailed onRetry={retry} />}
            <div className="grow">
              <CartLines quote={quote} onNavigate={close} />
            </div>
            {quote && (
              <div className="sticky -bottom-6 -mx-6 -mb-6 grid gap-4 border-t border-line bg-raised p-6">
                <FixCart quote={quote} />
                <Totals quote={quote} city={city} pending={pending} />
                <Button size="lg" loading={checking} onClick={async () => (await goToCheckout()) && close()}>
                  Checkout
                </Button>
                <Button variant="secondary" asChild>
                  <Link href="/cart" onClick={close}>
                    View cart and add a code
                  </Link>
                </Button>
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Dialog>
  );
}
