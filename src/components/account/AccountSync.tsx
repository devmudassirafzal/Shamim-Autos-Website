'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { mergeSavedLists, saveLists } from '@/actions/sync';
import { useCart } from '@/stores/cart';
import { useWishlist } from '@/stores/lists';

const SYNCED = 'sa-synced';
const isSignedIn = () => document.cookie.split('; ').includes('sa-account=1');
const current = () => ({ cart: useCart.getState().lines, wishlist: useWishlist.getState().ids });

/** Call before signing out, so the next person on this device does not see the cart. */
export function forgetLists() {
  sessionStorage.removeItem(SYNCED);
  useCart.getState().clear();
  useWishlist.setState({ ids: [] });
}

async function merge() {
  const before = JSON.stringify(current());
  const merged = await mergeSavedLists(current());
  if (!merged) return;
  // Something was added while we waited: join again, so it is not lost.
  if (JSON.stringify(current()) !== before) return merge();
  useCart.getState().setLines(merged.cart);
  useWishlist.setState({ ids: merged.wishlist });
}

/**
 * For signed-in customers: joins the cart and wishlist with the saved ones once per visit,
 * then saves each change. Does nothing for guests.
 */
export function AccountSync() {
  const pathname = usePathname();

  useEffect(() => {
    if (!isSignedIn() || sessionStorage.getItem(SYNCED)) return;
    sessionStorage.setItem(SYNCED, '1');
    merge().catch(() => sessionStorage.removeItem(SYNCED));
  }, [pathname]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (isSignedIn() && sessionStorage.getItem(SYNCED)) void saveLists(current()).catch(() => {});
      }, 1200);
    };
    const stops = [useCart.subscribe(changed), useWishlist.subscribe(changed)];
    return () => {
      clearTimeout(timer);
      for (const stop of stops) stop();
    };
  }, []);

  return null;
}
