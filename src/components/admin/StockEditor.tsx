'use client';

import { Check, Pencil } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { Popover } from 'radix-ui';
import { changeStockAction, setThresholdAction } from '@/actions/admin-inventory';
import { Button } from '@/components/ui/button';
import { controlClasses, Field, Input } from '@/components/ui/field';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';

const REASONS = {
  ADJUSTMENT: 'Counted again',
  PURCHASE: 'New stock arrived',
  RETURN: 'Returned by a customer',
  DAMAGE: 'Damaged or lost',
};

/** Quick stock edit: the new count and why, saved as a stock movement. */
export function StockEditor({
  variantId,
  stock,
  lowStockAt,
  label,
}: {
  variantId: string;
  stock: number;
  lowStockAt: number;
  label: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, start] = useTransition();
  const [next, setNext] = useState(String(stock));
  const [reason, setReason] = useState<keyof typeof REASONS>('ADJUSTMENT');
  const [note, setNote] = useState('');
  const [threshold, setThreshold] = useState(String(lowStockAt));
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  // Beside the button where there is room, so the whole form stays on screen; below it on phones.
  const [side, setSide] = useState<'left' | 'bottom'>('left');
  const change = Number(next) - stock;

  const save = () =>
    start(async () => {
      setError(undefined);
      if (threshold !== String(lowStockAt)) {
        const result = await setThresholdAction(variantId, threshold);
        if (!result.ok) return setError(result.message);
      }
      if (next !== String(stock)) {
        const result = await changeStockAction({ variantId, seen: stock, next, reason, note });
        if (!result.ok) return setError(result.fields?.next ?? result.fields?.reason ?? result.message);
      }
      toast.success(`Stock of ${label} saved.`);
      setOpen(false);
      router.refresh();
    });

  return (
    <Popover.Root
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (value) {
          setSide(window.matchMedia('(min-width: 640px)').matches ? 'left' : 'bottom');
          setNext(String(stock));
          setThreshold(String(lowStockAt));
          setNote('');
          setError(undefined);
        }
      }}
    >
      <Popover.Trigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Change stock of ${label}`}>
          <Pencil aria-hidden />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side={side}
          align={side === 'left' ? 'center' : 'end'}
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            // Focus without scrolling, so the popover is placed where it opened.
            event.preventDefault();
            input.current?.focus({ preventScroll: true });
            input.current?.select();
          }}
          className="z-50 grid w-80 max-w-[calc(100vw-24px)] gap-3 rounded-card border border-line-strong bg-raised p-4 shadow-overlay"
        >
          <p className="font-medium type-small">{label}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="In stock now"
              htmlFor={`stock-${variantId}`}
              hint={
                Number.isInteger(change) && change !== 0
                  ? `${change > 0 ? '+' : ''}${change} from ${stock}`
                  : `Was ${stock}`
              }
            >
              <Input
                ref={input}
                id={`stock-${variantId}`}
                inputMode="numeric"
                value={next}
                onChange={(event) => setNext(event.target.value.replace(/[^\d]/g, ''))}
                onKeyDown={(event) => event.key === 'Enter' && save()}
              />
            </Field>
            <Field label="Warn at" htmlFor={`low-${variantId}`} hint="Or below">
              <Input
                id={`low-${variantId}`}
                inputMode="numeric"
                value={threshold}
                onChange={(event) => setThreshold(event.target.value.replace(/[^\d]/g, ''))}
              />
            </Field>
          </div>
          <Field label="Why" htmlFor={`reason-${variantId}`}>
            <select
              id={`reason-${variantId}`}
              value={reason}
              onChange={(event) => setReason(event.target.value as keyof typeof REASONS)}
              className={cn(controlClasses, 'h-12 px-4 type-body')}
            >
              {Object.entries(REASONS).map(([key, text]) => (
                <option key={key} value={key}>
                  {text}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Note (optional)" htmlFor={`note-${variantId}`}>
            <Input
              id={`note-${variantId}`}
              placeholder="Supplier bill number"
              value={note}
              maxLength={200}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          {error && (
            <p role="alert" className="text-danger-ink type-small">
              {error}
            </p>
          )}
          <Button size="sm" loading={saving} onClick={save} disabled={next === '' || threshold === ''}>
            <Check aria-hidden className="size-4" /> Save
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
