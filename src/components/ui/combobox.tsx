'use client';

import { Command } from 'cmdk';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { controlClasses } from './field';

type ComboboxProps = {
  id?: string;
  label: string;
  options: readonly { value: string; label: string }[];
  value?: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  invalid?: boolean;
};

/** A select with a search box, for long lists such as car models. */
export function Combobox({
  id,
  label,
  options,
  value,
  onValueChange,
  placeholder = 'Choose one',
  searchPlaceholder = 'Type to search',
  emptyText = 'Nothing matches. Try a shorter word.',
  disabled,
  invalid,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-label={selected ? `${label}: ${selected.label}` : label}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={cn(
          controlClasses,
          'flex h-12 items-center justify-between gap-2 px-4 text-left type-body',
          !selected && 'text-muted',
        )}
      >
        <span className="truncate">{selected?.label ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          className="z-popover w-(--radix-popover-trigger-width) min-w-60 animate-pop-in overflow-hidden rounded-card border border-line-strong bg-raised text-fg shadow-overlay"
        >
          <Command label={label}>
            <div className="flex items-center gap-2 border-b border-line px-4">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <Command.Input
                placeholder={searchPlaceholder}
                className="h-12 w-full bg-transparent outline-none type-body placeholder:text-muted"
              />
            </div>
            <Command.List className="max-h-64 overflow-y-auto p-2">
              <Command.Empty className="px-3 py-6 text-center text-muted type-small">
                {emptyText}
              </Command.Empty>
              {options.map((option) => (
                <Command.Item
                  key={option.value}
                  value={option.label}
                  onSelect={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-3 type-body data-[selected=true]:bg-hover',
                    option.value === value && 'text-accent-ink',
                  )}
                >
                  {option.label}
                  {option.value === value && <Check className="size-4" aria-hidden />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
