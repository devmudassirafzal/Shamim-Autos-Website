import type { Metadata } from 'next';
import { WishlistView } from '@/components/lists/WishlistView';

export const metadata: Metadata = { title: 'Your wishlist', robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-page grid gap-8 py-8 sm:py-12">
      <header className="grid gap-2">
        <h1 className="type-h1">Your wishlist</h1>
        <p className="text-muted type-body">Saved on this device. Prices and stock are always up to date.</p>
      </header>
      <WishlistView />
    </div>
  );
}
