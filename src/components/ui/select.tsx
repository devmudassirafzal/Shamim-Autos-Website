'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Select as Primitive } from 'radix-ui';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { controlClasses } from './field';

type SelectProps = Pick<
  ComponentProps<typeof Primitive.Root>,
  'value' | 'defaultValue' | 'onValueChange' | 'name'
> &
  Omit<ComponentProps<typeof Primitive.Trigger>, 'value' | 'defaultValue' | 'name' | 'children'> & {
    options: readonly { value: string; label: string; disabled?: boolean }[];
    placeholder?: string;
  };

export function Select({
  options,
  placeholder = 'Choose one',
  value,
  defaultValue,
  onValueChange,
  name,
  disabled,
  className,
  ...trigger
}: SelectProps) {
  return (
    <Primitive.Root {...{ value, defaultValue, onValueChange, name, disabled }}>
      <Primitive.Trigger
        className={cn(
          controlClasses,
          'group flex h-12 items-center justify-between gap-2 px-4 text-left type-body data-placeholder:text-muted',
          className,
        )}
        {...trigger}
      >
        <span className="truncate">
          <Primitive.Value placeholder={placeholder} />
        </span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform duration-base group-data-[state=open]:rotate-180"
        />
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          position="popper"
          sideOffset={8}
          className="z-popover max-h-72 min-w-(--radix-select-trigger-width) animate-pop-in overflow-hidden rounded-card border border-line-strong bg-raised text-fg shadow-overlay"
        >
          <Primitive.Viewport className="p-2">
            {options.map((option) => (
              <Primitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-lg px-3 outline-none type-body data-disabled:pointer-events-none data-disabled:opacity-45 data-highlighted:bg-hover data-[state=checked]:text-accent-ink"
              >
                <Primitive.ItemText>{option.label}</Primitive.ItemText>
                <Primitive.ItemIndicator>
                  <Check className="size-4" aria-hidden />
                </Primitive.ItemIndicator>
              </Primitive.Item>
            ))}
          </Primitive.Viewport>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
