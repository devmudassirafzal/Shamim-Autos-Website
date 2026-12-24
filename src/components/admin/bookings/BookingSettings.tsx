'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import {
  blockDateAction,
  bookingRulesAction,
  saveHoursAction,
  serviceColourAction,
  unblockDateAction,
} from '@/actions/admin-bookings';
import { Button } from '@/components/ui/button';
import { controlClasses, Field, Input } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { type HoursRow, hoursProblems } from '@/lib/booking-status';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { bookingRulesSchema, type BookingRulesInput } from '@/schemas/admin-bookings';

const DAYS = [
  { weekday: 1, name: 'Monday' },
  { weekday: 2, name: 'Tuesday' },
  { weekday: 3, name: 'Wednesday' },
  { weekday: 4, name: 'Thursday' },
  { weekday: 5, name: 'Friday' },
  { weekday: 6, name: 'Saturday' },
  { weekday: 0, name: 'Sunday' },
];

type Scope = { id: string | null; name: string };

export function HoursEditor({ scopes, hours }: { scopes: Scope[]; hours: Record<string, HoursRow[]> }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // Open on the general hours, or on the first service with its own when there are no general ones.
  const first = hours.all?.length
    ? 'all'
    : (scopes.find((item) => item.id && hours[item.id]?.length)?.id ?? 'all');
  const [scope, setScope] = useState<string>(first);
  const [rows, setRows] = useState<HoursRow[]>(hours[first] ?? []);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string>();
  const problems = touched ? hoursProblems(rows) : {};
  const isService = scope !== 'all';

  const pick = (next: string) => {
    if (touched && !window.confirm('Leave without saving these hours?')) return;
    setScope(next);
    setRows(hours[next] ?? []);
    setTouched(false);
    setError(undefined);
  };
  const change = (index: number, patch: Partial<HoursRow>) => {
    setTouched(true);
    setRows(rows.map((row, at) => (at === index ? { ...row, ...patch } : row)));
  };
  const add = (weekday: number) => {
    setTouched(true);
    const last = [...rows].reverse().find((row) => row.weekday === weekday);
    setRows([
      ...rows,
      last
        ? { ...last, start: last.end, end: last.end < '20:00' ? '20:00' : '23:00' }
        : { weekday, start: '10:00', end: '19:00', slotMinutes: 60, capacity: 1 },
    ]);
  };

  const save = () => {
    setTouched(true);
    if (Object.keys(hoursProblems(rows)).length) {
      setError('Some rows need fixing.');
      return;
    }
    start(async () => {
      const result = await saveHoursAction({ serviceId: isService ? scope : null, rows });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(undefined);
      setTouched(false);
      toast.success('Opening hours saved.');
      router.refresh();
    });
  };

  return (
    <div className="grid gap-4">
      <Field label="Hours for" htmlFor="hours-scope" className="sm:max-w-xs">
        <select
          id="hours-scope"
          value={scope}
          onChange={(event) => pick(event.target.value)}
          className={cn(controlClasses, 'h-11 px-3')}
        >
          {scopes.map((item) => (
            <option key={item.id ?? 'all'} value={item.id ?? 'all'}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      {!isService && (
        <p className="text-muted type-small">
          General hours apply to every service that has no hours of its own. A day with no rows is closed.
        </p>
      )}
      {isService && !rows.length && (
        <p className="rounded-card border border-line p-3 text-muted type-small">
          This service uses the general hours.{' '}
          <button
            type="button"
            className="text-accent-ink underline underline-offset-4"
            onClick={() => {
              setRows(hours.all ?? []);
              setTouched(true);
            }}
          >
            Give it its own hours
          </button>
        </p>
      )}
      {(!isService || rows.length > 0) && (
        <ol className="grid gap-3">
          {DAYS.map(({ weekday, name }) => {
            const own = rows
              .map((row, index) => ({ row, index }))
              .filter(({ row }) => row.weekday === weekday);
            return (
              <li key={weekday} className="grid gap-2 rounded-card border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-medium type-small">{name}</h3>
                  {!own.length && <span className="type-mono-label text-muted">Closed</span>}
                </div>
                {own.map(({ row, index }) => (
                  <fieldset key={index} className="grid gap-2">
                    <legend className="sr-only">
                      {name}, hours {own.findIndex((item) => item.index === index) + 1}
                    </legend>
                    <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
                      <Field label="Opens" htmlFor={`open-${index}`}>
                        <Input
                          id={`open-${index}`}
                          type="time"
                          className="h-10 px-2"
                          value={row.start}
                          onChange={(event) => change(index, { start: event.target.value })}
                        />
                      </Field>
                      <Field label="Closes" htmlFor={`close-${index}`}>
                        <Input
                          id={`close-${index}`}
                          type="time"
                          className="h-10 px-2"
                          value={row.end}
                          onChange={(event) => change(index, { end: event.target.value })}
                        />
                      </Field>
                      <Field label="Slot (minutes)" htmlFor={`slot-${index}`}>
                        <Input
                          id={`slot-${index}`}
                          type="number"
                          inputMode="numeric"
                          min={10}
                          step={5}
                          className="h-10 px-2"
                          value={row.slotMinutes}
                          onChange={(event) => change(index, { slotMinutes: Number(event.target.value) })}
                        />
                      </Field>
                      <Field label="Cars at once" htmlFor={`cap-${index}`}>
                        <Input
                          id={`cap-${index}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          className="h-10 px-2"
                          value={row.capacity}
                          onChange={(event) => change(index, { capacity: Number(event.target.value) })}
                        />
                      </Field>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Remove these ${name} hours`}
                        onClick={() => {
                          setTouched(true);
                          setRows(rows.filter((_, at) => at !== index));
                        }}
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </Button>
                    </div>
                    {problems[index] && (
                      <p role="alert" className="text-danger-ink type-small">
                        {problems[index]}
                      </p>
                    )}
                  </fieldset>
                ))}
                <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => add(weekday)}>
                  <Plus aria-hidden className="size-4" />{' '}
                  {own.length ? 'Add a break or second shift' : 'Open this day'}
                </Button>
              </li>
            );
          })}
        </ol>
      )}
      {error && <FormMessage>{error}</FormMessage>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} loading={pending} disabled={!touched}>
          Save hours
        </Button>
        {isService && rows.length > 0 && (
          <Button
            variant="ghost"
            onClick={() => {
              setRows([]);
              setTouched(true);
            }}
          >
            Use the general hours instead
          </Button>
        )}
      </div>
    </div>
  );
}

export function ClosedDays({
  days,
  today,
}: {
  days: { id: string; day: string; label: string; reason: string | null }[];
  today: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [day, setDay] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  return (
    <div className="grid gap-4">
      <form
        noValidate
        className="grid items-end gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          start(async () => {
            const result = await blockDateAction({ day, reason });
            if (!result.ok) {
              setErrors(result.fields ?? { day: result.message });
              return;
            }
            setErrors({});
            setDay('');
            setReason('');
            toast.success(
              result.affected
                ? `Closed. ${result.affected} booking${result.affected === 1 ? ' is' : 's are'} already on that day: call them to move it.`
                : 'Closed for bookings on that day.',
            );
            router.refresh();
          });
        }}
      >
        <Field label="Date" htmlFor="closed-day" error={errors.day}>
          <Input
            id="closed-day"
            type="date"
            min={today}
            className="h-11 px-3"
            value={day}
            onChange={(event) => setDay(event.target.value)}
          />
        </Field>
        <Field label="Reason (optional)" htmlFor="closed-reason" error={errors.reason}>
          <Input
            id="closed-reason"
            className="h-11"
            placeholder="Eid ul Fitr"
            maxLength={120}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        </Field>
        <Button type="submit" loading={pending}>
          Close this day
        </Button>
      </form>
      {days.length ? (
        <ul className="grid gap-2">
          {days.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-control border border-line p-3"
            >
              <span className="type-small">
                <span className="font-medium">{item.label}</span>
                {item.reason && <span className="text-muted"> · {item.reason}</span>}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  start(async () => {
                    const result = await unblockDateAction(item.id);
                    if (result.ok) {
                      toast.success('Open for bookings again.');
                      router.refresh();
                    } else toast.error(result.message);
                  })
                }
              >
                Open again
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted type-small">No closed days coming up.</p>
      )}
    </div>
  );
}

export function BookingRulesForm({ rules }: { rules: BookingRulesInput }) {
  const { form, submit, message, done, pending } = useActionForm({
    schema: bookingRulesSchema,
    defaultValues: rules,
    action: bookingRulesAction,
  });
  const number = { valueAsNumber: true } as const;
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Earliest booking (minutes from now)"
          htmlFor="rule-notice"
          error={form.formState.errors.minNoticeMinutes?.message}
        >
          <Input
            id="rule-notice"
            type="number"
            inputMode="numeric"
            className="h-11"
            {...form.register('minNoticeMinutes', number)}
          />
        </Field>
        <Field
          label="Days ahead people can book"
          htmlFor="rule-days"
          error={form.formState.errors.daysAhead?.message}
        >
          <Input
            id="rule-days"
            type="number"
            inputMode="numeric"
            className="h-11"
            {...form.register('daysAhead', number)}
          />
        </Field>
        <Field
          label="Customers can change until (hours before)"
          htmlFor="rule-cutoff"
          error={form.formState.errors.changeCutoffHours?.message}
        >
          <Input
            id="rule-cutoff"
            type="number"
            inputMode="numeric"
            className="h-11"
            {...form.register('changeCutoffHours', number)}
          />
        </Field>
      </div>
      <TextField
        form={form}
        name="staffEmail"
        label="Send new bookings and quote requests to (optional)"
        hint="Empty sends them to every owner account."
        type="email"
        className="sm:max-w-md"
      />
      {message && <FormMessage>{message}</FormMessage>}
      {done && <FormMessage tone="success">Booking rules saved.</FormMessage>}
      <Button type="submit" loading={pending} className="justify-self-start">
        Save rules
      </Button>
    </form>
  );
}

export function ServiceColours({ services }: { services: { id: string; name: string; colour: string }[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  // The picker reports every colour while dragging; only the one it settles on is saved.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {services.map((service) => (
        <li key={service.id} className="flex items-center gap-3">
          <input
            id={`colour-${service.id}`}
            type="color"
            defaultValue={service.colour}
            className="size-10 shrink-0 cursor-pointer rounded-control border border-line bg-transparent"
            onChange={(event) => {
              const colour = event.target.value;
              clearTimeout(timer.current);
              timer.current = setTimeout(
                () =>
                  start(async () => {
                    const result = await serviceColourAction(service.id, colour);
                    if (result.ok) router.refresh();
                    else toast.error(result.message);
                  }),
                600,
              );
            }}
          />
          <label htmlFor={`colour-${service.id}`} className="type-small">
            {service.name}
          </label>
        </li>
      ))}
    </ul>
  );
}
