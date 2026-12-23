'use client';

import { ArrowRight, ChevronDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { VEHICLES } from '@/config/vehicles';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { modelYears, type Vehicle, vehicleParams } from '@/lib/vehicle';
import { useChooseVehicle, useVehicle } from '@/stores/vehicle';

type Size = 'hero' | 'compact' | 'dialog';

type VehicleFinderProps = {
  size: Size;
  /** Runs after the car is saved, for example to close a dialog. */
  onDone?: () => void;
  submitLabel?: string;
  className?: string;
  /** Car to start from when none is saved, such as the one a shared link shows. */
  initial?: Vehicle | null;
};

/**
 * Make → Model → Year → Variant. Native selects: they open the phone's own
 * picker, work with the keyboard and screen readers, and cost no extra JavaScript.
 */
export function VehicleFinder({ size, onDone, submitLabel, className, initial = null }: VehicleFinderProps) {
  const id = useId();
  const router = useRouter();
  const choose = useChooseVehicle();
  const saved = useVehicle((state) => state.vehicle);
  const hydrated = useHydrated();
  const current = (hydrated ? saved : null) ?? initial;

  // Starts from the saved car; the key below resets it when that car changes.
  return (
    <FinderForm
      key={current ? `${current.make}-${current.model}-${current.year}-${current.variant ?? ''}` : 'none'}
      {...{ id, size, className, current }}
      submitLabel={
        submitLabel ?? (size === 'hero' ? 'Find parts' : current ? 'Update my car' : 'Save my car')
      }
      onSubmit={(vehicle) => {
        if (size === 'hero') {
          useVehicle.getState().setVehicle(vehicle);
          router.push(`/shop?${new URLSearchParams(vehicleParams(vehicle))}`);
        } else {
          choose(vehicle);
        }
        onDone?.();
      }}
    />
  );
}

type FormProps = {
  id: string;
  size: Size;
  className?: string;
  current: Vehicle | null;
  submitLabel: string;
  onSubmit: (vehicle: Vehicle) => void;
  /** What the form is for, for screen readers. */
  label?: string;
  /** Keeps the button on when the chosen car is already the saved one. */
  alwaysSubmit?: boolean;
};

export function FinderForm({
  id,
  size,
  className,
  current,
  submitLabel,
  onSubmit,
  label = 'Find parts for your car',
  alwaysSubmit,
}: FormProps) {
  const [make, setMake] = useState(current?.make ?? '');
  const [model, setModel] = useState(current?.model ?? '');
  const [year, setYear] = useState(current ? String(current.year) : '');
  const [variant, setVariant] = useState(current?.variant ?? '');

  const models = VEHICLES.find((item) => item.name === make)?.models ?? [];
  const variants = models.find((item) => item.name === model)?.variants ?? [];
  const years = modelYears(make, model);
  const ready = Boolean(make && model && year);
  const unchanged =
    current &&
    current.make === make &&
    current.model === model &&
    String(current.year) === year &&
    (current.variant ?? '') === variant;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    onSubmit({ make, model, year: Number(year), ...(variant ? { variant } : {}) });
  };

  const isHero = size === 'hero';

  return (
    <form
      onSubmit={submit}
      aria-label={label}
      className={cn(
        'grid gap-4',
        isHero &&
          'rounded-card border border-line-strong bg-carbon/70 p-4 shadow-overlay backdrop-blur-xl sm:p-6 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end [.light_&]:bg-surface/80',
        size === 'compact' && 'gap-3',
        className,
      )}
    >
      <Choice
        id={`${id}-make`}
        label="Make"
        value={make}
        placeholder="Choose make"
        options={VEHICLES.map((item) => item.name)}
        onChange={(value) => {
          setMake(value);
          setModel('');
          setYear('');
          setVariant('');
        }}
      />
      <Choice
        id={`${id}-model`}
        label="Model"
        value={model}
        placeholder={make ? 'Choose model' : 'Choose a make first'}
        options={models.map((item) => item.name)}
        disabled={!make}
        onChange={(value) => {
          setModel(value);
          setYear('');
          setVariant('');
        }}
      />
      <Choice
        id={`${id}-year`}
        label="Year"
        value={year}
        placeholder={model ? 'Choose year' : 'Choose a model first'}
        options={years.map(String)}
        disabled={!model}
        onChange={setYear}
      />
      {(isHero || variants.length > 0) && (
        <Choice
          id={`${id}-variant`}
          label="Variant (optional)"
          value={variant}
          placeholder={variants.length ? 'Any variant' : 'No variants'}
          options={variants}
          allowEmpty
          disabled={!variants.length || !year}
          onChange={setVariant}
        />
      )}
      <Button
        type="submit"
        size={isHero ? 'lg' : 'md'}
        disabled={!ready || Boolean(unchanged && !isHero && !alwaysSubmit)}
        className={cn(isHero && 'lg:h-12', size !== 'hero' && 'w-full')}
      >
        {submitLabel}
        {isHero && <ArrowRight aria-hidden />}
      </Button>
    </form>
  );
}

type ChoiceProps = {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  options: readonly string[];
  disabled?: boolean;
  allowEmpty?: boolean;
  onChange: (value: string) => void;
};

function Choice({ id, label, value, placeholder, options, disabled, allowEmpty, onChange }: ChoiceProps) {
  return (
    <div className={cn('grid gap-2', disabled && 'opacity-60')}>
      <label htmlFor={id} className="type-mono-label text-muted">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            'h-12 w-full appearance-none truncate rounded-control border border-control bg-surface pr-10 pl-4 text-fg transition-[border-color,box-shadow] duration-fast type-body hover:border-fg focus-visible:border-accent-ink focus-visible:shadow-glow-md focus-visible:outline-none disabled:cursor-not-allowed',
            !value && 'text-muted',
          )}
        >
          <option value="" disabled={!allowEmpty}>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted"
        />
      </div>
    </div>
  );
}
