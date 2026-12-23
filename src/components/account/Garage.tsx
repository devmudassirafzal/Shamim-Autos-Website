'use client';

import { Car, Star, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { addToGarage, removeFromGarage, setDefaultCar } from '@/actions/account';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { FinderForm } from '@/components/vehicle/VehicleFinder';
import { type ActionResult, OFFLINE } from '@/lib/action-result';
import { type Vehicle, vehicleLabel, vehicleParams } from '@/lib/vehicle';
import type { GarageCar } from '@/server/garage';
import { useVehicle } from '@/stores/vehicle';
import { DefaultTag } from './DefaultTag';

/** The default car is also the car the shop filters by. */
const shopFor = ({ make, model, year, variant }: Vehicle) =>
  useVehicle.getState().setVehicle({ make, model, year, ...(variant && { variant }) });

export function Garage({ cars }: { cars: GarageCar[] }) {
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);

  const run = (action: () => Promise<ActionResult>, onDone?: () => void) =>
    startTransition(async () => {
      const result = await action().catch(() => ({ ok: false, message: OFFLINE }) as const);
      setMessage(result.ok ? undefined : result.message);
      if (result.ok) onDone?.();
    });

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="grid gap-3" aria-busy={pending}>
        {message && <FormMessage>{message}</FormMessage>}
        {!cars.length && (
          <p className="flex items-center gap-3 rounded-card border border-line bg-surface p-5 text-muted type-body">
            <Car className="size-6 shrink-0 text-accent-ink" aria-hidden />
            No cars yet. Add yours and we show you the parts that fit it.
          </p>
        )}
        <ul className="grid gap-3">
          {cars.map((car) => {
            const label = vehicleLabel(car);
            return (
              <li key={car.id} className="grid gap-3 rounded-card border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <Car className="size-6 text-accent-ink" aria-hidden />
                  <span className="grow type-h4">{label}</span>
                  {car.isPrimary && <DefaultTag />}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="secondary">
                    <Link href={`/shop?${new URLSearchParams(vehicleParams(car))}`} prefetch={false}>
                      Shop parts
                    </Link>
                  </Button>
                  {!car.isPrimary && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      aria-label={`Make ${label} the default car`}
                      onClick={() =>
                        run(
                          () => setDefaultCar(car.id),
                          () => shopFor(car),
                        )
                      }
                    >
                      <Star aria-hidden /> Make default
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    aria-label={`Remove ${label}`}
                    onClick={() => run(() => removeFromGarage(car.id))}
                  >
                    <Trash2 aria-hidden /> Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <section aria-labelledby="add-car" className="grid gap-4 rounded-card border border-line bg-raised p-5">
        <h2 id="add-car" className="type-h3">
          Add a car
        </h2>
        <FinderForm
          key={formKey}
          id="garage"
          size="compact"
          current={null}
          submitLabel="Add to my garage"
          onSubmit={(vehicle) =>
            run(
              () => addToGarage(vehicle),
              () => {
                if (!cars.length) shopFor(vehicle);
                setFormKey((key) => key + 1);
              },
            )
          }
        />
      </section>
    </div>
  );
}
