'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useWatch } from 'react-hook-form';
import { type StaffSlots, staffSlotsAction, walkInAction } from '@/actions/admin-bookings';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import type { ActionResult } from '@/lib/action-result';
import { walkInSchema, type WalkInInput } from '@/schemas/admin-bookings';

type Service = { id: string; name: string; packages: { id: string; name: string }[] };

export function WalkInForm({
  services,
  today,
  initial,
  action = walkInAction,
  submitLabel = 'Save booking',
}: {
  services: Service[];
  today: string;
  /** Prefilled values, such as the customer of a quote being booked in. */
  initial?: Partial<WalkInInput>;
  action?: (input: WalkInInput) => Promise<ActionResult<{ id: string; reference: string }>>;
  submitLabel?: string;
}) {
  const router = useRouter();
  const [day, setDay] = useState(today);
  // The slots and the service and day they were loaded for, so a new choice shows as loading.
  const [loaded, setLoaded] = useState<{ key: string; slots: StaffSlots | null } | null>(null);
  const { form, submit, message, pending } = useActionForm({
    schema: walkInSchema,
    defaultValues: {
      serviceId: services[0]?.id ?? '',
      packageId: '',
      slot: '',
      squeeze: false,
      at: '',
      name: '',
      phone: '',
      email: '',
      vehicle: '',
      notes: '',
      staffNote: '',
      ...initial,
    },
    action,
    onDone: (_, result) => {
      toast.success(`Booked: ${result.reference}.`);
      router.push(`/admin/bookings/${result.id}`);
    },
  });
  const [serviceId, slot, squeeze] = useWatch({
    control: form.control,
    name: ['serviceId', 'slot', 'squeeze'],
  });
  const service = services.find((item) => item.id === serviceId);

  const key = serviceId && day ? `${serviceId}|${day}` : '';
  const loading = Boolean(key) && loaded?.key !== key;
  const slots = loaded?.key === key ? loaded.slots : null;
  useEffect(() => {
    if (!key) return;
    let live = true;
    staffSlotsAction(serviceId, day).then(
      (result) => live && setLoaded({ key, slots: result.ok ? result : null }),
      () => live && setLoaded({ key, slots: null }),
    );
    return () => {
      live = false;
    };
  }, [key, serviceId, day]);

  const fieldError = (name: 'slot' | 'at' | 'serviceId') =>
    form.getFieldState(name, form.formState).error?.message;

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <section className="grid gap-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="type-h4">Service and time</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Service" htmlFor="walkin-service" error={fieldError('serviceId')}>
            <select
              id="walkin-service"
              className={cn(controlClasses, 'h-11 px-3')}
              {...form.register('serviceId', {
                onChange: () => {
                  form.setValue('packageId', '');
                  form.setValue('slot', '');
                },
              })}
            >
              {services.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          {service?.packages.length ? (
            <Field label="Package (optional)" htmlFor="walkin-package">
              <select
                id="walkin-package"
                className={cn(controlClasses, 'h-11 px-3')}
                {...form.register('packageId')}
              >
                <option value="">No package</option>
                {service.packages.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
        </div>

        <Checkbox
          label="Fit it in at another time (outside the slots, or when the slot is full)"
          checked={squeeze}
          onCheckedChange={(value) => form.setValue('squeeze', value === true)}
        />

        {squeeze ? (
          <TextField
            form={form}
            name="at"
            label="Date and time"
            type="datetime-local"
            className="sm:max-w-xs"
          />
        ) : (
          <div className="grid gap-3">
            <Field label="Day" htmlFor="walkin-day" className="sm:max-w-xs">
              <input
                id="walkin-day"
                type="date"
                min={today}
                value={day}
                onChange={(event) => {
                  setDay(event.target.value);
                  form.setValue('slot', '');
                }}
                className={cn(controlClasses, 'h-11 px-3')}
              />
            </Field>
            <fieldset
              className="grid gap-2"
              aria-describedby={fieldError('slot') ? 'walkin-slot-error' : undefined}
            >
              <legend className="mb-2 font-medium type-small">Free times</legend>
              {loading ? (
                <p className="text-muted type-small" role="status">
                  Checking free times…
                </p>
              ) : slots?.blocked ? (
                <p className="text-warn-ink type-small">Closed for bookings: {slots.blocked}</p>
              ) : slots?.slots.length ? (
                <div className="flex flex-wrap gap-2">
                  {slots.slots.map((item) => (
                    <label
                      key={item.startsAt}
                      className={cn(
                        'inline-flex h-10 cursor-pointer items-center gap-2 rounded-pill border border-line-strong px-3 tabular-nums type-small has-[:focus-visible]:border-accent-ink',
                        slot === item.startsAt && 'border-neon bg-neon/10',
                      )}
                    >
                      <input
                        type="radio"
                        value={item.startsAt}
                        className="sr-only"
                        {...form.register('slot')}
                      />
                      {item.time}
                      {item.capacity > 1 && (
                        <span className="type-mono-label text-muted">{item.left} left</span>
                      )}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-muted type-small">
                  No free times on this day. Choose another day or fit it in.
                </p>
              )}
              {fieldError('slot') && (
                <p id="walkin-slot-error" role="alert" className="text-danger-ink type-small">
                  {fieldError('slot')}
                </p>
              )}
            </fieldset>
          </div>
        )}
      </section>

      <section className="grid gap-4 rounded-card border border-line bg-surface p-4 sm:p-5">
        <h2 className="type-h4">Customer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField form={form} name="name" label="Full name" autoComplete="off" />
          <TextField
            form={form}
            name="phone"
            label="Mobile number"
            type="tel"
            inputMode="tel"
            autoComplete="off"
          />
          <TextField
            form={form}
            name="email"
            label="Email (optional)"
            hint="They get the confirmation by email"
            type="email"
            autoComplete="off"
          />
          <TextField form={form} name="vehicle" label="Car (optional)" placeholder="Toyota Corolla 2018" />
        </div>
        <Field label="What they want (optional)" htmlFor="walkin-notes">
          <Textarea id="walkin-notes" rows={2} className="min-h-20" {...form.register('notes')} />
        </Field>
        <Field label="Staff note (optional)" htmlFor="walkin-staff" hint="Only staff see this.">
          <Textarea id="walkin-staff" rows={2} className="min-h-20" {...form.register('staffNote')} />
        </Field>
      </section>

      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" loading={pending} className="justify-self-start">
        {submitLabel}
      </Button>
    </form>
  );
}
