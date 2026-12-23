'use client';

import { CarFront, CircleAlert, CircleCheck, CircleX, Globe } from 'lucide-react';
import { useState } from 'react';
import { VehicleFinder } from '@/components/vehicle/VehicleFinder';
import { type Fitment, type FitRow, getFitment } from '@/lib/fitment';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { vehicleLabel } from '@/lib/vehicle';
import { useVehicle } from '@/stores/vehicle';

const RESULT: Record<
  Fitment,
  { title: (car: string) => string; text: string; Icon: typeof CircleCheck; tone: string }
> = {
  fits: {
    title: (car) => `Fits your ${car}`,
    text: 'Your car is on the compatible list for this part.',
    Icon: CircleCheck,
    tone: 'border-neon/50 text-accent-ink',
  },
  universal: {
    title: () => 'Universal fit',
    text: 'Made to fit most cars. Check the size in the specifications.',
    Icon: Globe,
    tone: 'border-line-strong text-accent-ink',
  },
  check: {
    title: (car) => `Check fitment for your ${car}`,
    text: 'We have not confirmed this for your exact car. Send us your car details on WhatsApp and we will check before you order.',
    Icon: CircleAlert,
    tone: 'border-warn-ink/50 text-warn-ink',
  },
  no: {
    title: (car) => `Not listed for your ${car}`,
    text: 'This part is listed for other cars or variants. Ask us on WhatsApp for the right one.',
    Icon: CircleX,
    tone: 'border-warn-ink/50 text-warn-ink',
  },
};

/** "Does it fit?" for the saved car, worked out in the browser from the product's compatible list. */
export function FitChecker({ isUniversal, fitRows }: { isUniversal: boolean; fitRows: FitRow[] }) {
  const saved = useVehicle((state) => state.vehicle);
  const vehicle = useHydrated() ? saved : null;
  const [changing, setChanging] = useState(false);

  if (!vehicle || changing)
    return (
      <section
        aria-labelledby="fit-title"
        className="grid gap-4 rounded-card border border-line bg-surface p-4"
      >
        <h2 id="fit-title" className="flex items-center gap-2 font-display font-bold">
          <CarFront className="size-5 text-accent-ink" aria-hidden /> Does it fit your car?
        </h2>
        <VehicleFinder size="compact" submitLabel="Check fit" onDone={() => setChanging(false)} />
      </section>
    );

  const fitment = getFitment({ isUniversal, compatibility: fitRows }, vehicle);
  const result = RESULT[fitment];
  return (
    <section
      aria-live="polite"
      className={cn('flex items-start gap-3 rounded-card border bg-surface p-4', result.tone)}
    >
      <result.Icon className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div className="grid grow gap-1">
        <h2 className="font-display font-bold">{result.title(vehicleLabel(vehicle))}</h2>
        <p className="text-muted type-small">{result.text}</p>
      </div>
      <button
        type="button"
        onClick={() => setChanging(true)}
        className="shrink-0 py-1 font-medium text-fg underline type-small"
      >
        Change car
      </button>
    </section>
  );
}
