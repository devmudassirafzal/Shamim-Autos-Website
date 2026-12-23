'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { cartCount, useCart, useCartDrawer } from '@/stores/cart';

export function CartCount() {
  const count = useCart(cartCount);
  if (!useHydrated() || count === 0) return null;
  return (
    // The key restarts the small pop each time the number changes.
    <span
      key={count}
      className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 animate-pop-in place-items-center rounded-pill bg-neon px-1 font-mono text-[0.6875rem] font-bold text-void"
    >
      {count > 99 ? '99+' : count}
      <span className="sr-only"> in cart</span>
    </span>
  );
}

/** Opens the cart drawer. On phones it only shows on product pages, which have no bottom bar. */
export function CartLink({ className }: { className: string }) {
  const pathname = usePathname();
  const hasOwnCart = pathname === '/cart' || pathname === '/checkout';
  return (
    <Link
      href="/cart"
      data-cart-icon
      onClick={(event) => {
        if (hasOwnCart || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        useCartDrawer.getState().setOpen(true);
      }}
      className={cn(className, !pathname.startsWith('/product/') && 'max-lg:hidden')}
    >
      <span className="sr-only">Cart</span>
      <ShoppingCart className="size-5" aria-hidden />
      <CartCount />
    </Link>
  );
}
