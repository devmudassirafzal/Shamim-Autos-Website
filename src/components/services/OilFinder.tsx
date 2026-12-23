'use client';

import { CalendarCheck, Droplets, Filter, Gauge, ShoppingCart } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { addToCart } from '@/components/product/add-to-cart';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { FinderForm } from '@/components/vehicle/VehicleFinder';
import { whatsappLink } from '@/config/site';
import { useHydrated } from '@/hooks/use-hydrated';
import { formatPaisa } from '@/lib/money';
import type { ProductCard } from '@/lib/product';
import { type Vehicle, vehicleLabel } from '@/lib/vehicle';
import { chooseAndBook } from '@/stores/booking';
import { useVehicle } from '@/stores/vehicle';

type Advice = {
  viscosity: string;
  litres: number;
  changeIntervalKm: number | null;
  note: string | null;
  oil: { card: ProductCard; variantId: string; bottles: number; bottleLitres: number | null } | null;
  filter: { card: ProductCard; variantId: string } | null;
};

type State =
  | { status: 'idle' }
  | { status: 'loading'; vehicle: Vehicle }
  | { status: 'done'; vehicle: Vehicle; advice: Advice | null }
  | { status: 'failed'; vehicle: Vehicle; message: string };

const litres = (value: number) => `${value.toLocaleString('en-PK', { maximumFractionDigits: 1 })} L`;

function Part({
  card,
  variantId,
  quantity,
  label,
}: {
  card: ProductCard;
  variantId: string;
  quantity: number;
  label: string;
}) {
  const variant = card.variants.find((item) => item.id === variantId) ?? card.variants[0]!;
  const image = card.images[0];
  return (
    <li className="flex items-center gap-4 rounded-control border border-line bg-surface p-3">
      <div className="relative size-16 shrink-0 overflow-hidden rounded-control bg-raised">
        {image && <Image src={image.url} alt="" fill sizes="64px" className="object-cover" />}
      </div>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <span className="type-mono-label text-muted">{label}</span>
        <Link
          href={`/product/${card.slug}`}
          prefetch={false}
          className="truncate font-medium type-body hover:text-accent-ink"
        >
          {card.name}
        </Link>
        <span className="text-muted tabular-nums type-small">
          {quantity > 1 ? `${quantity} × ` : ''}
          {formatPaisa(variant.price)}
          {variant.stock <= 0 && ' · Out of stock'}
        </span>
      </div>
    </li>
  );
}

/** Make, model and year in; the oil grade, how much, and the filter out, from the shop's own table. */
export function OilFinder() {
  const hydrated = useHydrated();
  const saved = useVehicle((store) => store.vehicle);
  const [state, setState] = useState<State>({ status: 'idle' });
  const addButton = useRef<HTMLButtonElement>(null);

  async function find(vehicle: Vehicle) {
    setState({ status: 'loading', vehicle });
    try {
      const params = new URLSearchParams({
        make: vehicle.make,
        model: vehicle.model,
        year: String(vehicle.year),
      });
      if (vehicle.variant) params.set('variant', vehicle.variant);
      const response = await fetch(`/api/oil?${params}`);
      const body = (await response.json()) as { advice: Advice | null; message?: string };
      if (!response.ok) throw new Error(body.message ?? 'We could not look that up.');
      setState({ status: 'done', vehicle, advice: body.advice });
    } catch (problem) {
      setState({
        status: 'failed',
        vehicle,
        message:
          problem instanceof Error && !problem.message.includes('fetch')
            ? problem.message
            : 'You seem to be offline. Please try again.',
      });
    }
  }

  function addAll() {
    if (state.status !== 'done' || !state.advice) return;
    const { oil, filter } = state.advice;
    let added = false;
    for (const part of [oil && { ...oil, quantity: oil.bottles }, filter && { ...filter, quantity: 1 }]) {
      if (!part) continue;
      const variant = part.card.variants.find((item) => item.id === part.variantId);
      if (variant) added = addToCart(variant, { quantity: part.quantity, from: addButton.current }) || added;
    }
    return added;
  }

  const advice = state.status === 'done' ? state.advice : null;
  const label = 'vehicle' in state ? vehicleLabel(state.vehicle) : '';

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
      <FinderForm
        key={hydrated && saved ? vehicleLabel(saved) : 'empty'}
        id="oil-finder"
        size="compact"
        current={hydrated ? saved : null}
        submitLabel="Find my oil"
        label="Find the right oil for your car"
        alwaysSubmit
        onSubmit={find}
        className="rounded-card border border-line bg-surface p-4 sm:p-6"
      />

      <div aria-live="polite" aria-busy={state.status === 'loading'} className="min-h-64">
        {state.status === 'idle' && (
          <div className="grid h-full min-h-64 place-content-center justify-items-center gap-3 rounded-card border border-dashed border-line p-6 text-center">
            <Droplets className="size-8 text-accent-ink" aria-hidden />
            <p className="max-w-xs text-muted type-body">
              Choose your car to see the oil grade, how many litres it takes and the right filter.
            </p>
          </div>
        )}

        {state.status === 'loading' && (
          <div className="grid gap-4 rounded-card border border-line p-6" aria-label="Looking up your oil">
            <span className="h-6 w-1/2 animate-pulse rounded-pill bg-raised" />
            <div className="grid grid-cols-3 gap-3">
              {[0, 1, 2].map((item) => (
                <span key={item} className="h-20 animate-pulse rounded-control bg-raised" />
              ))}
            </div>
            <span className="h-22 animate-pulse rounded-control bg-raised" />
          </div>
        )}

        {state.status === 'failed' && (
          <div className="grid gap-3 rounded-card border border-line p-6">
            <p className="type-body">{state.message}</p>
            <Button
              type="button"
              variant="secondary"
              className="justify-self-start"
              onClick={() => find(state.vehicle)}
            >
              Try again
            </Button>
          </div>
        )}

        {state.status === 'done' && !advice && (
          <div className="grid gap-4 rounded-card border border-line p-6">
            <h3 className="type-h4">We do not have {label} in our oil table yet</h3>
            <p className="text-muted type-body">
              Send us your car and engine on WhatsApp and we will tell you the right oil, or book an oil
              change and we will choose it for you.
            </p>
            <div className="flex flex-wrap gap-3">
              <WhatsAppButton
                href={whatsappLink(`Hi Shamim Autos, which engine oil is right for my ${label}?`)}
              >
                Ask on WhatsApp
              </WhatsAppButton>
              <Button type="button" variant="secondary" onClick={() => chooseAndBook({ vehicle: label })}>
                <CalendarCheck aria-hidden />
                Book oil change
              </Button>
            </div>
          </div>
        )}

        {advice && (
          <div className="grid animate-rise-in gap-5 rounded-card border border-neon/40 bg-surface p-4 shadow-glow-sm sm:p-6">
            <p className="type-mono-label text-muted">Recommended for {label}</p>
            <dl className="grid grid-cols-3 gap-3">
              {[
                { icon: Gauge, term: 'Grade', value: advice.viscosity },
                { icon: Droplets, term: 'Amount', value: litres(advice.litres) },
                {
                  icon: Filter,
                  term: 'Change every',
                  value: advice.changeIntervalKm
                    ? `${advice.changeIntervalKm.toLocaleString('en-PK')} km`
                    : 'Ask us',
                },
              ].map(({ icon: Icon, term, value }) => (
                <div key={term} className="grid gap-1 rounded-control border border-line bg-raised/50 p-3">
                  <dt className="flex items-center gap-1.5 type-mono-label text-muted">
                    <Icon className="size-3.5 text-accent-ink" aria-hidden />
                    {term}
                  </dt>
                  <dd className="font-display text-lg font-bold sm:text-xl">{value}</dd>
                </div>
              ))}
            </dl>

            {(advice.oil || advice.filter) && (
              <ul className="grid gap-3" aria-label="Parts for this oil change">
                {advice.oil && (
                  <Part
                    card={advice.oil.card}
                    variantId={advice.oil.variantId}
                    quantity={advice.oil.bottles}
                    label={
                      advice.oil.bottles > 1 ? `Engine oil · ${advice.oil.bottles} bottles` : 'Engine oil'
                    }
                  />
                )}
                {advice.filter && (
                  <Part
                    card={advice.filter.card}
                    variantId={advice.filter.variantId}
                    quantity={1}
                    label="Oil filter"
                  />
                )}
              </ul>
            )}
            {advice.note && <p className="text-muted type-small">{advice.note}</p>}

            <div className="flex flex-wrap gap-3">
              {(advice.oil || advice.filter) && (
                <Button ref={addButton} type="button" onClick={addAll}>
                  <ShoppingCart aria-hidden />
                  Add to cart
                </Button>
              )}
              <Button type="button" variant="secondary" onClick={() => chooseAndBook({ vehicle: label })}>
                <CalendarCheck aria-hidden />
                Book oil change
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
