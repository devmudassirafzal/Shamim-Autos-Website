'use client';

import { CarFront, Check } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { vehicleLabel } from '@/lib/vehicle';
import { useVehicle } from '@/stores/vehicle';

// The picker loads only when someone opens it.
const VehicleDialog = dynamic(() => import('@/components/vehicle/VehicleDialog'), { ssr: false });

export function VehiclePill() {
  const [open, setOpen] = useState(false);
  const saved = useVehicle((state) => state.vehicle);
  const vehicle = useHydrated() ? saved : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={vehicle ? `Your car: ${vehicleLabel(vehicle)}. Change or clear` : 'Add your car'}
        className={cn(
          'flex h-11 items-center gap-2 rounded-pill border px-3 font-medium transition-[border-color,box-shadow] duration-base type-small hover:border-neon hover:shadow-glow-sm',
          vehicle ? 'border-neon/60' : 'border-control',
        )}
      >
        <CarFront className={cn('size-5 shrink-0', vehicle && 'text-neon')} aria-hidden />
        {/* On a phone the green car and tick say enough; the name would push the menu off the screen. */}
        <span className="max-w-32 truncate max-sm:hidden">
          {vehicle ? vehicleLabel(vehicle, false) : 'Add your car'}
        </span>
        {vehicle && <Check className="size-4 shrink-0 text-neon" strokeWidth={3} aria-hidden />}
      </button>
      {open && <VehicleDialog onClose={() => setOpen(false)} />}
    </>
  );
}
