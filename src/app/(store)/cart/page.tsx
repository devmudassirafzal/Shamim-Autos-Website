import type { Metadata } from 'next';
import { CartView } from '@/components/cart/CartView';

export const metadata: Metadata = { title: 'Your cart', robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-page grid gap-8 py-8 sm:py-12">
      <h1 className="type-h1">Your cart</h1>
      <CartView />
    </div>
  );
}
