'use client';

import { Check } from 'lucide-react';
import {
  Checkbox as CheckboxPrimitive,
  RadioGroup as RadioPrimitive,
  Slider as SliderPrimitive,
  Switch as SwitchPrimitive,
} from 'radix-ui';
import { type ComponentProps, type ReactNode, useId } from 'react';
import { cn } from '@/lib/utils';

const box =
  'grid size-6 shrink-0 place-items-center border border-control bg-surface transition-[background-color,border-color,box-shadow] duration-fast hover:border-fg disabled:cursor-not-allowed disabled:opacity-45 aria-invalid:border-danger-ink data-[state=checked]:border-neon-deep data-[state=checked]:bg-neon';

function Row({
  id,
  label,
  disabled,
  children,
}: {
  id: string;
  label: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center gap-3">
      {children}
      <label htmlFor={id} className={cn('select-none type-body', disabled && 'opacity-45')}>
        {label}
      </label>
    </div>
  );
}

export function Checkbox({
  label,
  ...props
}: ComponentProps<typeof CheckboxPrimitive.Root> & { label: string }) {
  const id = useId();
  return (
    <Row id={id} label={label} disabled={props.disabled}>
      <CheckboxPrimitive.Root id={id} className={cn(box, 'rounded-md')} {...props}>
        <CheckboxPrimitive.Indicator className="animate-pop-in text-void">
          <Check className="size-4" strokeWidth={3} aria-hidden />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
    </Row>
  );
}

export const RadioGroup = ({ className, ...props }: ComponentProps<typeof RadioPrimitive.Root>) => (
  <RadioPrimitive.Root className={cn('grid', className)} {...props} />
);

export function Radio({ label, ...props }: ComponentProps<typeof RadioPrimitive.Item> & { label: string }) {
  const id = useId();
  return (
    <Row id={id} label={label} disabled={props.disabled}>
      <RadioPrimitive.Item id={id} className={cn(box, 'rounded-pill')} {...props}>
        <RadioPrimitive.Indicator className="size-2.5 animate-pop-in rounded-pill bg-void" />
      </RadioPrimitive.Item>
    </Row>
  );
}

export function Switch({ label, ...props }: ComponentProps<typeof SwitchPrimitive.Root> & { label: string }) {
  const id = useId();
  return (
    <Row id={id} label={label} disabled={props.disabled}>
      <SwitchPrimitive.Root
        id={id}
        className="h-7 w-12 shrink-0 rounded-pill border border-control bg-raised px-[3px] transition-colors duration-base hover:border-fg disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:border-neon-deep data-[state=checked]:bg-neon"
        {...props}
      >
        <SwitchPrimitive.Thumb className="block size-5 rounded-pill bg-fg transition-transform duration-base ease-out-expo data-[state=checked]:translate-x-5 data-[state=checked]:bg-void" />
      </SwitchPrimitive.Root>
    </Row>
  );
}

type SliderProps = ComponentProps<typeof SliderPrimitive.Root> & { thumbLabels: string[] };

/** One thumb per value. `thumbLabels` names each thumb for screen readers. */
export function Slider({ className, thumbLabels, ...props }: SliderProps) {
  return (
    <SliderPrimitive.Root
      className={cn(
        'relative flex h-11 w-full touch-none items-center select-none data-disabled:opacity-45',
        className,
      )}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-pill bg-control/50">
        <SliderPrimitive.Range className="absolute h-full bg-neon" />
      </SliderPrimitive.Track>
      {thumbLabels.map((label) => (
        <SliderPrimitive.Thumb
          key={label}
          aria-label={label}
          className="block size-6 rounded-pill border-2 border-neon bg-void transition-[transform,box-shadow] duration-fast hover:shadow-glow-md focus-visible:shadow-glow-md active:scale-110"
        />
      ))}
    </SliderPrimitive.Root>
  );
}
