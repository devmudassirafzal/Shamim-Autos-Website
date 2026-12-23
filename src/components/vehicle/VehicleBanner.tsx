'use client';

import { CarFront, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { type Vehicle, vehicleLabel } from '@/lib/vehicle';
import { useChooseVehicle } from '@/stores/vehicle';

const VehicleDialog = dynamic(() => import('./VehicleDialog'), { ssr: false });

type VehicleBannerProps = {
  /** The car the list is filtered for, or null when none is chosen. */
  vehicle: Vehicle | null;
  /** False when the car comes from a shared link and differs from the customer's own. */
  ownCar: boolean;
  allParts: boolean;
  /** Link that switches between "only parts that fit" and "all parts". */
  toggleHref: string;
};

export function VehicleBanner({ vehicle, ownCar, allParts, toggleHref }: VehicleBannerProps) {
  const [open, setOpen] = useState(false);
  const choose = useChooseVehicle();

  if (!vehicle)
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-dashed border-line-strong bg-surface p-4">
        <CarFront className="size-6 shrink-0 text-accent-ink" aria-hidden />
        <p className="grow type-body">
          <span className="font-medium">Add your car</span>
          <span className="text-muted"> to see only the parts that fit it.</span>
        </p>
        <Button size="sm" onClick={() => setOpen(true)} className="lg:hidden">
          Add your car
        </Button>
        {open && <VehicleDialog onClose={() => setOpen(false)} />}
      </div>
    );

  const name = vehicleLabel(vehicle);
  return (
    <div
      role="status"
      className="relative flex flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-card border border-neon/40 bg-surface p-4 shadow-glow-sm"
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-neon" />
      <CarFront className="size-6 shrink-0 text-accent-ink" aria-hidden />
      <p className="grow type-body">
        {allParts ? (
          <>
            Showing all parts. Badges show what fits {ownCar ? 'your' : ''}{' '}
            <strong className="font-display">{name}</strong>.
          </>
        ) : (
          <>
            Showing parts that fit {ownCar ? 'your' : ''} <strong className="font-display">{name}</strong>
          </>
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="secondary" size="sm">
          <Link prefetch={false} href={toggleHref} scroll={false}>
            {allParts ? 'Only parts that fit' : 'Show all parts'}
          </Link>
        </Button>
        {ownCar ? (
          <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
            Change car
          </Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => choose(vehicle)}>
            Make it my car
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label="Clear car" onClick={() => choose(null)}>
          <X aria-hidden />
        </Button>
      </div>
      {open && <VehicleDialog onClose={() => setOpen(false)} />}
    </div>
  );
}
