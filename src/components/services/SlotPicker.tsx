'use client';

import { CalendarX2, RotateCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatClock, formatShortDay } from '@/lib/booking-text';
import { cn } from '@/lib/utils';

type DaySlots = { day: string; slots: { startsAt: string; time: string; left: number; capacity: number }[] };

type Props = {
  service: string;
  value: string;
  onChange: (startsAt: string) => void;
  error?: string;
  /** When moving a booking: its own place counts as free. */
  reference?: string;
  bookingKey?: string;
  /** The booking's own time when moving it: shown, but not to be picked. */
  current?: string;
  /** Bumped after a failed booking, so the times are loaded again. */
  reload?: number;
  id?: string;
};

const noon = (day: string) => new Date(`${day}T12:00:00+05:00`);

/** A strip of dates, then the free times of the chosen date. Only free times can be picked. */
export function SlotPicker({
  service,
  value,
  onChange,
  error,
  reference,
  bookingKey,
  current,
  reload = 0,
  id = 'slot',
}: Props) {
  const [days, setDays] = useState<DaySlots[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ service });
    if (reference) params.set('reference', reference);
    if (bookingKey) params.set('key', bookingKey);
    fetch(`/api/slots?${params}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as { days: DaySlots[]; message?: string };
        if (!response.ok) throw new Error(body.message ?? 'We could not load the free times.');
        setFailed(null);
        setDays(body.days);
        setDay((previous) => {
          if (previous && body.days.some((item) => item.day === previous && item.slots.length))
            return previous;
          return body.days.find((item) => item.slots.length)?.day ?? null;
        });
      })
      .catch((problem: Error) => {
        if (problem.name !== 'AbortError')
          setFailed(
            problem.message.startsWith('We') || problem.message.startsWith('Too')
              ? problem.message
              : 'We could not load the free times.',
          );
      });
    return () => controller.abort();
  }, [service, reference, bookingKey, reload, attempt]);

  // Drops a chosen time that is no longer free.
  useEffect(() => {
    if (!days || !value) return;
    if (!days.some((item) => item.slots.some((slot) => slot.startsAt === value))) onChange('');
  }, [days, value, onChange]);

  const moveFocus = useCallback((event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...(strip.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])];
    const index = buttons.indexOf(event.currentTarget);
    const next =
      event.key === 'Home'
        ? buttons[0]
        : event.key === 'End'
          ? buttons.at(-1)
          : buttons[index + (event.key === 'ArrowRight' ? 1 : -1)];
    if (!next) return;
    event.preventDefault();
    next.focus();
    next.click();
  }, []);

  const chosen = days?.find((item) => item.day === day);
  const noneAtAll = days && !days.some((item) => item.slots.length);

  return (
    <fieldset className="grid gap-4" aria-describedby={error ? `${id}-note` : undefined}>
      <legend className="mb-2 font-medium type-small">Date and time</legend>

      {failed ? (
        <div className="flex flex-wrap items-center gap-3 rounded-control border border-line p-4">
          <p className="text-muted type-body">{failed}</p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setFailed(null);
              setDays(null);
              setAttempt((count) => count + 1);
            }}
          >
            <RotateCw aria-hidden />
            Try again
          </Button>
        </div>
      ) : !days ? (
        <div className="grid gap-4" aria-busy="true" aria-label="Loading free times">
          <div className="flex gap-2 overflow-hidden">
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index} className="h-18 w-16 shrink-0 animate-pulse rounded-card bg-raised" />
            ))}
          </div>
          <span className="h-11 w-2/3 animate-pulse rounded-pill bg-raised" />
        </div>
      ) : noneAtAll ? (
        <p className="flex items-start gap-3 rounded-control border border-line p-4 text-muted type-body">
          <CalendarX2 className="mt-0.5 size-5 shrink-0" aria-hidden />
          There are no free times in the coming weeks. Please call or message us and we will fit you in.
        </p>
      ) : (
        <>
          <div
            ref={strip}
            role="radiogroup"
            aria-label="Date"
            className="-mx-1 flex snap-x [scrollbar-width:thin] gap-2 overflow-x-auto px-1 pt-1 pb-3"
          >
            {days.map((item) => {
              const date = noon(item.day);
              const [weekday, number, month] = formatShortDay(date).split(' ');
              const selected = item.day === day;
              const open = item.slots.length > 0;
              return (
                <button
                  key={item.day}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${formatShortDay(date)}${open ? `, ${item.slots.length} free times` : ', no free times'}`}
                  tabIndex={selected || (!day && open) ? 0 : -1}
                  disabled={!open}
                  onKeyDown={moveFocus}
                  onClick={() => setDay(item.day)}
                  className={cn(
                    'grid w-16 shrink-0 snap-start justify-items-center gap-0.5 rounded-card border py-2.5 transition-[border-color,background-color,box-shadow] duration-fast',
                    selected
                      ? 'border-neon bg-neon text-void shadow-glow-sm'
                      : 'border-line bg-surface hover:border-fg disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line',
                  )}
                >
                  <span className={cn('type-mono-label', selected ? 'text-void' : 'text-muted')}>
                    {weekday}
                  </span>
                  <span className="font-display text-xl leading-none font-bold">{number}</span>
                  <span className={cn('type-mono-label', selected ? 'text-void' : 'text-muted')}>
                    {month}
                  </span>
                </button>
              );
            })}
          </div>

          {chosen && (
            <div
              role="radiogroup"
              aria-label={`Time on ${formatShortDay(noon(chosen.day))}`}
              className="flex flex-wrap gap-2"
            >
              {chosen.slots.map((slot) => {
                const selected = slot.startsAt === value;
                const mine = slot.startsAt === current;
                return (
                  <button
                    key={slot.startsAt}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={mine}
                    onClick={() => onChange(slot.startsAt)}
                    className={cn(
                      'inline-flex h-11 min-w-24 items-center justify-center gap-2 rounded-pill border px-4 tabular-nums transition-[border-color,background-color,box-shadow] duration-fast type-body',
                      selected
                        ? 'border-neon bg-neon font-semibold text-void shadow-glow-sm'
                        : 'border-control hover:border-fg disabled:cursor-not-allowed disabled:border-dashed disabled:hover:border-control',
                    )}
                  >
                    {formatClock(new Date(slot.startsAt))}
                    {mine && <span className="type-mono-label text-muted">Your time</span>}
                    {slot.left === 1 && slot.capacity > 1 && !selected && !mine && (
                      <span className="type-mono-label text-warn-ink">Last place</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {error && (
        <p id={`${id}-note`} role="alert" className="text-danger-ink type-small">
          {error}
        </p>
      )}
    </fieldset>
  );
}
