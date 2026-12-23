'use client';

import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

type QuantityStepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  label?: string;
};

const stepButton =
  'grid size-11 place-items-center rounded-pill transition-[transform,background-color] duration-fast hover:bg-hover active:scale-90 disabled:pointer-events-none disabled:opacity-45';

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  disabled,
  label = 'Quantity',
}: QuantityStepperProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex w-fit items-center rounded-pill border border-control',
        disabled && 'opacity-45',
      )}
    >
      <button
        type="button"
        aria-label="One less"
        className={stepButton}
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <Minus className="size-4" aria-hidden />
      </button>
      <output aria-live="polite" className="min-w-8 text-center tabular-nums type-h4">
        {value}
      </output>
      <button
        type="button"
        aria-label="One more"
        className={stepButton}
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  );
}
