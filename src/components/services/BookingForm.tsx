'use client';

import { CalendarCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { bookServiceAction } from '@/actions/bookings';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { formatPaisa } from '@/lib/money';
import { cn } from '@/lib/utils';
import { bookingSchema } from '@/schemas/services';
import { useBookingPick } from '@/stores/booking';
import { SlotPicker } from './SlotPicker';

export type BookingOptions = {
  service: 'oil-change' | 'decoration';
  packages: { id: string; name: string; pricePaisa: number | null }[];
  oilBrands: string[];
  addons: { id: string; name: string; pricePaisa: number | null }[];
  offerings: { id: string; name: string }[];
  prefill: {
    name: string;
    phone: string;
    email: string;
    vehicle: string;
    garage: string[];
    /** From a product page's "Book installation" link. */
    products?: string;
  };
};

const select = cn(controlClasses, 'h-12 appearance-none px-4 type-body');

export function BookingForm({ service, packages, oilBrands, addons, offerings, prefill }: BookingOptions) {
  const router = useRouter();
  const [reload, setReload] = useState(0);
  const isOil = service === 'oil-change';

  const { form, submit, message, pending } = useActionForm({
    schema: bookingSchema,
    defaultValues: {
      service,
      name: prefill.name,
      phone: prefill.phone,
      email: prefill.email,
      vehicle: prefill.vehicle,
      packageId: isOil
        ? (packages.find((item) => item.name === 'Standard')?.id ?? packages[0]?.id ?? '')
        : '',
      oilPreference: '',
      addonIds: [],
      offeringId: '',
      products: prefill.products ?? '',
      startsAt: '',
      notes: '',
    },
    action: async (values) => {
      const result = await bookServiceAction(values);
      // Someone took the time first: show the times again.
      if (!result.ok && result.fields?.startsAt) setReload((count) => count + 1);
      return result;
    },
    onDone: (_, { reference, key }) => router.push(`/bookings/${reference}?key=${key}&new=1`),
  });

  // A package card, the Oil Finder or a service row above filled in part of the form.
  const count = useBookingPick((state) => state.count);
  useEffect(() => {
    if (!count) return;
    const { packageId, offeringId, vehicle } = useBookingPick.getState();
    if (packageId) form.setValue('packageId', packageId, { shouldValidate: true });
    if (offeringId) form.setValue('offeringId', offeringId, { shouldValidate: true });
    if (vehicle) form.setValue('vehicle', vehicle, { shouldValidate: true });
  }, [count, form]);

  const startsAt = useWatch({ control: form.control, name: 'startsAt' });
  const setSlot = useCallback(
    (value: string) => form.setValue('startsAt', value, { shouldValidate: Boolean(value) }),
    [form],
  );
  const error = (name: Parameters<typeof form.getFieldState>[0]) =>
    form.getFieldState(name, form.formState).error?.message;

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-8"
      aria-label={isOil ? 'Book an oil change' : 'Book an installation'}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField form={form} name="name" label="Your name" autoComplete="name" />
        <TextField
          form={form}
          name="phone"
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="03XX XXXXXXX"
          hint="We call or WhatsApp you on this number."
        />
        <TextField
          form={form}
          name="vehicle"
          label="Your car"
          placeholder="Toyota Corolla 2019"
          list={prefill.garage.length ? 'garage-cars' : undefined}
          hint={prefill.garage.length ? 'Pick from your garage or type another car.' : undefined}
        />
        {prefill.garage.length > 0 && (
          <datalist id="garage-cars">
            {prefill.garage.map((car) => (
              <option key={car} value={car} />
            ))}
          </datalist>
        )}
        <TextField
          form={form}
          name="email"
          label="Email (optional)"
          type="email"
          autoComplete="email"
          hint="For your confirmation and a reminder the day before."
        />
      </div>

      {isOil && packages.length > 0 && (
        <fieldset className="grid gap-3">
          <legend className="mb-2 font-medium type-small">Package</legend>
          <Controller
            control={form.control}
            name="packageId"
            render={({ field }) => (
              <div className="grid gap-2 sm:grid-cols-3">
                {packages.map((item) => (
                  <label
                    key={item.id}
                    className={cn(
                      'flex min-h-14 cursor-pointer items-center gap-3 rounded-control border px-4 py-3 transition-[border-color,box-shadow] duration-fast has-focus-visible:shadow-glow-sm',
                      field.value === item.id
                        ? 'border-neon shadow-glow-sm'
                        : 'border-control hover:border-fg',
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <input
                        type="radio"
                        name={field.name}
                        value={item.id}
                        checked={field.value === item.id}
                        onChange={() => field.onChange(item.id)}
                        className="size-5 accent-[var(--color-neon)]"
                      />
                      <span className="grid">
                        <span className="font-semibold type-body">{item.name}</span>
                        <span className="text-muted tabular-nums type-small">
                          {item.pricePaisa === null ? 'Ask us' : formatPaisa(item.pricePaisa)}
                        </span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          />
          {error('packageId') && (
            <p role="alert" className="text-danger-ink type-small">
              {error('packageId')}
            </p>
          )}
        </fieldset>
      )}

      {isOil && (
        <Field
          label="Oil preference (optional)"
          htmlFor="field-oilPreference"
          hint="We will use the brand you prefer when we have it."
        >
          <select id="field-oilPreference" className={select} {...form.register('oilPreference')}>
            <option value="">No preference, recommend one</option>
            {oilBrands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </Field>
      )}

      {!isOil && offerings.length > 0 && (
        <Field label="What should we fit or do?" htmlFor="field-offeringId" error={error('offeringId')}>
          <select
            id="field-offeringId"
            className={select}
            aria-invalid={Boolean(error('offeringId')) || undefined}
            aria-describedby={error('offeringId') ? 'field-offeringId-note' : undefined}
            {...form.register('offeringId')}
          >
            <option value="" disabled>
              Choose a service
            </option>
            {offerings.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      )}

      {addons.length > 0 && (
        <fieldset className="grid gap-1">
          <legend className="mb-2 font-medium type-small">Add-ons (optional)</legend>
          <Controller
            control={form.control}
            name="addonIds"
            render={({ field }) => (
              <div className="grid gap-x-6 sm:grid-cols-2">
                {addons.map((addon) => (
                  <Checkbox
                    key={addon.id}
                    label={`${addon.name}${addon.pricePaisa === null ? '' : `, ${formatPaisa(addon.pricePaisa)}`}`}
                    checked={field.value.includes(addon.id)}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked ? [...field.value, addon.id] : field.value.filter((id) => id !== addon.id),
                      )
                    }
                  />
                ))}
              </div>
            )}
          />
        </fieldset>
      )}

      {!isOil && (
        <Field
          label="Products bought or to buy (optional)"
          htmlFor="field-products"
          hint="For example: the seat covers you bought from us, or the LED kit you want us to bring."
          error={error('products')}
        >
          <Textarea id="field-products" rows={3} className="min-h-24" {...form.register('products')} />
        </Field>
      )}

      <SlotPicker
        service={service}
        value={startsAt}
        onChange={setSlot}
        error={error('startsAt')}
        reload={reload}
      />

      <Field label="Notes (optional)" htmlFor="field-notes" error={error('notes')}>
        <Textarea
          id="field-notes"
          rows={3}
          className="min-h-24"
          placeholder="Anything we should know before you arrive"
          {...form.register('notes')}
        />
      </Field>

      <div className="grid gap-4">
        {message && <FormMessage>{message}</FormMessage>}
        <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto sm:justify-self-start">
          <CalendarCheck aria-hidden />
          {isOil ? 'Book oil change' : 'Book installation'}
        </Button>
        <p className="text-muted type-small">
          Pay at the shop when the work is done. You can cancel or move your booking online.
        </p>
      </div>
    </form>
  );
}
