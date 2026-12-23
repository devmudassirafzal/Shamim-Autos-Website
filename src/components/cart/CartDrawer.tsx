'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCartDrawer } from '@/stores/cart';

const CartDrawerPanel = dynamic(() => import('./CartDrawerPanel'), { ssr: false });

/** Loads the drawer the first time it opens. The cart and checkout pages show the cart themselves. */
export function CartDrawer() {
  const { open, setOpen } = useCartDrawer();
  const pathname = usePathname();
  const [used, setUsed] = useState(false);
  if (open && !used) setUsed(true);

  // Moving to another page closes it.
  useEffect(() => setOpen(false), [pathname, setOpen]);

  if (!used || pathname === '/cart' || pathname === '/checkout') return null;
  return <CartDrawerPanel open={open} onOpenChange={setOpen} />;
}
