'use client';

import { Share2, ShoppingCart, Zap } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from '@/lib/toast';
import { Badge } from '@/components/ui/badge';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { CopyRow } from '@/components/ui/copy-row';
import { Price } from '@/components/ui/price';
import { QuantityStepper } from '@/components/ui/quantity-stepper';
import { whatsappLink } from '@/config/site';
import { useHydrated } from '@/hooks/use-hydrated';
import { formatPaisa } from '@/lib/money';
import { type CardVariant, defaultVariant, stockLabel, stockState } from '@/lib/product';
import { cn } from '@/lib/utils';
import { vehicleLabel } from '@/lib/vehicle';
import { useCart } from '@/stores/cart';
import { useVehicle } from '@/stores/vehicle';
import { addToCart } from '../add-to-cart';
import { CompareButton } from '../CompareButton';
import { VariantPicker } from '../VariantPicker';
import { WishlistButton } from '../WishlistButton';

type PurchasePanelProps = {
  id: string;
  name: string;
  url: string;
  variants: CardVariant[];
  /** Fit checker and delivery estimate, placed between the price and the buttons. */
  children?: React.ReactNode;
};

export function PurchasePanel({ id, name, url, variants, children }: PurchasePanelProps) {
  const router = useRouter();
  const [variantId, setVariantId] = useState(defaultVariant({ variants }).id);
  const [quantity, setQuantity] = useState(1);
  const variant = variants.find((item) => item.id === variantId)!;
  const state = stockState([variant]);
  const soldOut = variant.stock <= 0;
  const savedCar = useVehicle((store) => store.vehicle);
  const car = useHydrated() ? savedCar : null;

  // The sticky phone bar appears once the main buttons scroll out of view.
  const buttons = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const node = buttons.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) =>
      setShowBar(!entry!.isIntersecting && entry!.boundingClientRect.top < 0),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const optionName = variant.name === 'Standard' ? '' : ` (${variant.name})`;
  const message = [
    'Hi Shamim Autos, I want to order:',
    `${name}${optionName}`,
    `SKU: ${variant.sku}${variant.partNumber ? `, part number ${variant.partNumber}` : ''}`,
    `Price: ${formatPaisa(variant.price)} × ${quantity}`,
    car ? `My car: ${vehicleLabel(car)}` : null,
    url,
  ]
    .filter(Boolean)
    .join('\n');

  // Straight to checkout with this item and whatever is already in the cart.
  const buyNow = () => {
    const { lines, addItem } = useCart.getState();
    const inCart = lines.find((line) => line.variantId === variant.id)?.quantity ?? 0;
    if (inCart < quantity) addItem(variant.id, quantity - inCart, variant.stock);
    router.push('/checkout');
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url });
      } catch {
        // Closing the share sheet is not an error.
      }
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success('Link copied');
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Price amount={variant.price} compareAt={variant.compareAt} size="lg" />
        {variant.compareAt && variant.compareAt > variant.price && (
          <p className="font-medium text-accent-ink type-small">
            You save {formatPaisa(variant.compareAt - variant.price)}
          </p>
        )}
      </div>

      <div className="grid gap-2 type-small sm:grid-cols-2">
        <CopyRow label="SKU" value={variant.sku} />
        {variant.partNumber && <CopyRow label="OEM part number" value={variant.partNumber} />}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge status={state}>{stockLabel(state, variant.stock)}</Badge>
      </div>

      <VariantPicker
        variants={variants}
        value={variantId}
        onChange={(next) => {
          setVariantId(next);
          setQuantity(1);
        }}
      />

      {children}

      <div ref={buttons} className="grid gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <QuantityStepper
            value={quantity}
            onChange={setQuantity}
            max={Math.max(variant.stock, 1)}
            disabled={soldOut}
          />
          <Button
            size="lg"
            className="grow"
            disabled={soldOut}
            onClick={(event) => addToCart(variant, { quantity, from: event.currentTarget })}
          >
            <ShoppingCart aria-hidden /> {soldOut ? 'Out of stock' : 'Add to cart'}
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Button variant="secondary" size="lg" disabled={soldOut} onClick={buyNow}>
            <Zap aria-hidden /> Buy now
          </Button>
          <WhatsAppButton size="lg" href={whatsappLink(message)}>
            Order on WhatsApp
          </WhatsAppButton>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-2 font-medium type-small">
            <WishlistButton productId={id} name={name} className="size-10" />
            Wishlist
          </span>
          <CompareButton productId={id} name={name} withLabel />
          <button
            type="button"
            onClick={share}
            className="inline-flex h-11 items-center gap-2 px-1 font-medium type-small hover:text-accent-ink"
          >
            <Share2 className="size-5" aria-hidden /> Share
          </button>
        </div>
      </div>

      <div
        aria-hidden={!showBar}
        inert={!showBar}
        className={cn(
          'surface-dark fixed inset-x-0 bottom-0 z-header flex items-center gap-3 border-t border-line !bg-carbon/95 px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-lg transition-transform duration-base ease-out-expo lg:hidden',
          showBar ? 'translate-y-0' : 'translate-y-full',
        )}
      >
        <div className="grid min-w-0 grow">
          <span className="truncate text-muted type-small">{name}</span>
          <span className="font-display text-lg font-bold tabular-nums">{formatPaisa(variant.price)}</span>
        </div>
        <Button
          disabled={soldOut}
          onClick={(event) => addToCart(variant, { quantity, from: event.currentTarget })}
        >
          <ShoppingCart aria-hidden /> {soldOut ? 'Out of stock' : 'Add to cart'}
        </Button>
      </div>
    </div>
  );
}
