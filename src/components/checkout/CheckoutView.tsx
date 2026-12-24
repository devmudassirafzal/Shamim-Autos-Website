'use client';

import { ShoppingCart } from 'lucide-react';
import { CartFailed } from '@/components/cart/CartFailed';
import { useQuote } from '@/components/cart/use-quote';
import { ListEmpty } from '@/components/lists/ListStates';
import { Skeleton } from '@/components/ui/states';
import { useDeliveryCity } from '@/hooks/use-delivery-city';
import { useHydrated } from '@/hooks/use-hydrated';
import type { AccountInfo } from '@/server/order-view';
import { useCart } from '@/stores/cart';
import { useState } from 'react';
import { CheckoutForm, type Selection } from './CheckoutForm';

export type SavedAddress = {
  id: string;
  label: string | null;
  recipient: string;
  phone: string;
  line1: string;
  landmark: string | null;
  city: string;
  isDefault: boolean;
};

export type CheckoutViewProps = {
  accounts: AccountInfo[];
  addresses: SavedAddress[];
  account: { name: string; phone: string; email: string } | null;
  /** The shop's address for store pickup, from Settings. */
  pickupAddress: string | null;
};

/** Waits for the cart, which only the browser knows, then shows the form with live prices. */
export function CheckoutView(props: CheckoutViewProps) {
  const hydrated = useHydrated();
  const { lines, coupon } = useCart();
  const [city] = useDeliveryCity();
  const [selection, setSelection] = useState<Selection>({ delivery: 'COURIER' });
  const [placed, setPlaced] = useState(false);

  const quoteCity = selection.city ?? props.addresses[0]?.city ?? city;
  const result = useQuote(
    hydrated && lines.length
      ? { lines, ...(coupon && { coupon }), ...selection, city: quoteCity || undefined }
      : null,
  );

  if (placed)
    return (
      <p role="status" className="py-24 text-center type-h3">
        Order placed. Opening your order…
      </p>
    );
  if (hydrated && !lines.length)
    return (
      <ListEmpty
        Icon={ShoppingCart}
        title="Your cart is empty"
        text="Add something to your cart first, then come back here to order."
      />
    );
  if (result.failed && !result.quote) return <CartFailed onRetry={result.retry} />;
  if (!result.quote)
    return (
      <div
        role="status"
        aria-label="Loading checkout"
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]"
      >
        <Skeleton className="h-[640px]" />
        <Skeleton className="h-96" />
      </div>
    );
  return (
    <CheckoutForm
      {...props}
      rememberedCity={city}
      quote={result.quote}
      pending={result.pending}
      onSelection={setSelection}
      onQuote={result.replace}
      onPlaced={() => setPlaced(true)}
    />
  );
}
