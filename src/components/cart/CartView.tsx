'use client';

import { ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { ListEmpty } from '@/components/lists/ListStates';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { Skeleton } from '@/components/ui/states';
import { CITY_OPTIONS } from '@/config/cities';
import { useDeliveryCity } from '@/hooks/use-delivery-city';
import { CartFailed } from './CartFailed';
import { CartLines } from './CartLines';
import { CouponField } from './CouponField';
import { FixCart } from './FixCart';
import { FreeDeliveryBar, Totals } from './Totals';
import { useCartQuote } from './use-cart-quote';

export function CartView() {
  const { quote, pending, failed, retry, isEmpty, checking, goToCheckout } = useCartQuote();
  const [city, setCity] = useDeliveryCity();

  if (isEmpty)
    return (
      <ListEmpty
        Icon={ShoppingCart}
        title="Your cart is empty"
        text="Parts and accessories you add will wait for you here."
      />
    );
  if (failed && !quote) return <CartFailed onRetry={retry} />;
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12">
      <section aria-label="Items" className="grid gap-4">
        {quote && <FixCart quote={quote} />}
        <div className="rounded-card border border-line bg-surface px-4 sm:px-6">
          {quote ? <CartLines quote={quote} /> : <Skeleton className="my-6 h-48" />}
        </div>
        <Link href="/shop" className="w-fit py-2 font-medium text-accent-ink type-small hover:underline">
          Continue shopping
        </Link>
      </section>
      <section
        aria-label="Summary"
        className="grid gap-5 rounded-card border border-line bg-raised p-5 sm:p-6 lg:sticky lg:top-[calc(var(--header-height)+24px)]"
      >
        <h2 className="type-h3">Summary</h2>
        {quote ? (
          <>
            <FreeDeliveryBar quote={quote} />
            <div className="grid gap-2">
              <label htmlFor="cart-city" className="font-medium type-small">
                Deliver to
              </label>
              <Combobox
                id="cart-city"
                label="Deliver to"
                options={CITY_OPTIONS}
                value={city ?? undefined}
                onValueChange={setCity}
                placeholder="Choose your city"
                searchPlaceholder="Type your city"
              />
            </div>
            <CouponField quote={quote} pending={pending} />
            <Totals quote={quote} city={city} pending={pending} />
            <Button size="lg" loading={checking} onClick={goToCheckout}>
              Checkout
            </Button>
            <p className="text-center text-muted type-small">
              Cash on Delivery, JazzCash, EasyPaisa or bank transfer
            </p>
          </>
        ) : (
          <Skeleton className="h-72" />
        )}
      </section>
    </div>
  );
}
