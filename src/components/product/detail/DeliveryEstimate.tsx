'use client';

import { Truck } from 'lucide-react';
import { CITIES, type City } from '@/config/delivery';
import { useDeliveryCity } from '@/hooks/use-delivery-city';

type Estimates = Partial<Record<City, { minDays: number; maxDays: number }>>;

/** Days come from the server with the page; picking a city needs no request. */
export function DeliveryEstimate({ estimates }: { estimates: Estimates }) {
  // The server knows no city, so it renders Lahore first. Checkout knows more cities than this short list.
  const [saved, setCity] = useDeliveryCity();
  const city: City = saved ? (CITIES.find((name) => name === saved) ?? 'Other city') : 'Lahore';
  const estimate = estimates[city];
  const days =
    estimate &&
    (estimate.minDays === estimate.maxDays
      ? `${estimate.minDays}`
      : `${estimate.minDays}–${estimate.maxDays}`);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-card border border-line bg-surface p-4">
      <Truck className="size-5 shrink-0 text-accent-ink" aria-hidden />
      <p className="grow type-small" aria-live="polite">
        {estimate ? (
          <>
            Delivered in <strong className="text-fg">{days} days</strong>{' '}
            {city === 'Other city' ? 'to most cities' : `to ${city}`}
          </>
        ) : (
          'Ask us on WhatsApp for delivery time to your city'
        )}
        <span className="block text-muted">Cash on delivery available. Store pickup too.</span>
      </p>
      <label className="sr-only" htmlFor="delivery-city">
        Your city
      </label>
      <select
        id="delivery-city"
        value={city}
        onChange={(event) => {
          setCity(event.target.value);
        }}
        className="h-11 rounded-pill border border-control bg-raised px-4 type-small focus-visible:border-accent-ink focus-visible:shadow-glow-md focus-visible:outline-none"
      >
        {CITIES.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
