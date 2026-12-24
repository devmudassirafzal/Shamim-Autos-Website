'use client';

import { ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Controller } from 'react-hook-form';
import {
  commerceAction,
  deleteRateAction,
  deleteZoneAction,
  rateAction,
  standardZonesAction,
  zoneAction,
} from '@/actions/admin-money';
import { Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { PROVINCES } from '@/config/cities';
import { useActionForm } from '@/hooks/use-action-form';
import { formatPaisa, rupeesInput } from '@/lib/money';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  type CommerceInput,
  commerceSchema,
  type RateInput,
  rateSchema,
  splitCities,
  type ZoneInput,
  zoneSchema,
} from '@/schemas/admin-money';

export type RateRow = {
  id: string;
  name: string;
  minOrderPaisa: number | null;
  maxWeightGrams: number | null;
  pricePaisa: number;
  extraKgPaisa: number;
  freeAbovePaisa: number | null;
  minDays: number;
  maxDays: number;
  isActive: boolean;
};

export type ZoneRow = {
  id: string;
  name: string;
  cities: string[];
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
  rates: RateRow[];
};

const kg = (grams: number) => `${Number((grams / 1000).toFixed(3))} kg`;

/** "Rs 250 up to 2 kg, then Rs 100 a kg · free from Rs 10,000 · 2–4 days" */
const rateText = (rate: RateRow) =>
  [
    rate.maxWeightGrams === null
      ? formatPaisa(rate.pricePaisa)
      : `${formatPaisa(rate.pricePaisa)} up to ${kg(rate.maxWeightGrams)}${rate.extraKgPaisa ? `, then ${formatPaisa(rate.extraKgPaisa)} a kg` : ''}`,
    rate.minOrderPaisa ? `for orders from ${formatPaisa(rate.minOrderPaisa)}` : null,
    rate.freeAbovePaisa !== null ? `free from ${formatPaisa(rate.freeAbovePaisa)}` : null,
    rate.minDays === rate.maxDays ? `${rate.minDays} days` : `${rate.minDays}–${rate.maxDays} days`,
  ]
    .filter(Boolean)
    .join(' · ');

export function ZoneList({ zones }: { zones: ZoneRow[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="grid gap-3">
      {zones.map((zone) => (
        <ZoneCard key={zone.id} zone={zone} />
      ))}
      {adding ? (
        <div className="rounded-card border border-line p-4">
          <ZoneForm
            zoneId={null}
            initial={{
              name: '',
              cities: '',
              isDefault: false,
              isActive: true,
              sortOrder: String(zones.length + 1),
            }}
            onClose={() => setAdding(false)}
          />
        </div>
      ) : (
        <Button variant="secondary" size="sm" className="justify-self-start" onClick={() => setAdding(true)}>
          <Plus aria-hidden /> Add a zone
        </Button>
      )}
    </div>
  );
}

function ZoneCard({ zone }: { zone: ZoneRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addingRate, setAddingRate] = useState(false);
  const [editingRate, setEditingRate] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const removeZone = () => {
    if (!window.confirm(`Delete the zone "${zone.name}" and its rates? This cannot be undone.`)) return;
    start(async () => {
      const result = await deleteZoneAction(zone.id);
      if (!result.ok) return toast.error(result.message);
      toast.success('Zone deleted.');
      router.refresh();
    });
  };
  const removeRate = (rate: RateRow) => {
    if (!window.confirm(`Delete the rate "${rate.name}"? Rates already on orders are switched off instead.`))
      return;
    start(async () => {
      const result = await deleteRateAction(rate.id);
      if (!result.ok) return toast.error(result.message);
      toast.success('Rate removed.');
      router.refresh();
    });
  };

  return (
    <article className={cn('rounded-card border border-line', !zone.isActive && 'opacity-80')}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 p-4 text-left"
      >
        <span className="font-medium">{zone.name}</span>
        {zone.isDefault && <Tag tone="info">Every other city</Tag>}
        {!zone.isActive && <Tag>Off</Tag>}
        <span className="text-muted type-small">
          {zone.isDefault && !zone.cities.length
            ? `${zone.rates.length} rate${zone.rates.length === 1 ? '' : 's'}`
            : `${zone.cities.length} cit${zone.cities.length === 1 ? 'y' : 'ies'} · ${zone.rates.length} rate${zone.rates.length === 1 ? '' : 's'}`}
        </span>
        <ChevronDown
          aria-hidden
          className={cn('ml-auto size-5 text-muted transition-transform duration-base', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="grid gap-4 border-t border-line p-4">
          {editing ? (
            <ZoneForm
              zoneId={zone.id}
              initial={{
                name: zone.name,
                cities: zone.cities.join('\n'),
                isDefault: zone.isDefault,
                isActive: zone.isActive,
                sortOrder: String(zone.sortOrder),
              }}
              onClose={() => setEditing(false)}
            />
          ) : (
            <>
              {zone.cities.length > 0 && (
                <p className="text-muted type-small">
                  {zone.cities.slice(0, 30).join(', ')}
                  {zone.cities.length > 30 && ` and ${zone.cities.length - 30} more`}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                  <Pencil aria-hidden /> Edit zone
                </Button>
                <Button size="sm" variant="ghost" onClick={removeZone} loading={pending}>
                  <Trash2 aria-hidden /> Delete zone
                </Button>
              </div>
            </>
          )}

          <div className="grid gap-2">
            <h3 className="font-medium type-small">Rates</h3>
            <p className="text-muted type-small">
              Checkout uses the cheapest rate that fits the parcel and the order value.
            </p>
            <ul className="grid gap-2">
              {zone.rates.map((rate) =>
                editingRate === rate.id ? (
                  <li key={rate.id} className="rounded-control border border-line p-3">
                    <RateForm
                      zoneId={zone.id}
                      rateId={rate.id}
                      initial={{
                        name: rate.name,
                        minOrder: rupeesInput(rate.minOrderPaisa),
                        maxWeight: rate.maxWeightGrams === null ? '' : String(rate.maxWeightGrams / 1000),
                        price: rupeesInput(rate.pricePaisa),
                        extraKg: rate.extraKgPaisa ? rupeesInput(rate.extraKgPaisa) : '',
                        freeAbove: rupeesInput(rate.freeAbovePaisa),
                        minDays: String(rate.minDays),
                        maxDays: String(rate.maxDays),
                        isActive: rate.isActive,
                      }}
                      onClose={() => setEditingRate(null)}
                    />
                  </li>
                ) : (
                  <li
                    key={rate.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-3 py-2"
                  >
                    <span className="min-w-0 type-small">
                      <span className="font-medium">{rate.name}</span>
                      {!rate.isActive && <span className="text-muted"> (off)</span>}
                      <span className="block text-muted">{rateText(rate)}</span>
                    </span>
                    <span className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit the rate ${rate.name}`}
                        onClick={() => setEditingRate(rate.id)}
                      >
                        <Pencil aria-hidden />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete the rate ${rate.name}`}
                        onClick={() => removeRate(rate)}
                      >
                        <Trash2 aria-hidden />
                      </Button>
                    </span>
                  </li>
                ),
              )}
            </ul>
            {addingRate ? (
              <div className="rounded-control border border-line p-3">
                <RateForm
                  zoneId={zone.id}
                  rateId={null}
                  initial={{
                    name: zone.rates.length ? 'Large orders' : 'Courier',
                    minOrder: '',
                    maxWeight: '2',
                    price: '',
                    extraKg: '',
                    freeAbove: '',
                    minDays: '2',
                    maxDays: '4',
                    isActive: true,
                  }}
                  onClose={() => setAddingRate(false)}
                />
              </div>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                className="justify-self-start"
                onClick={() => setAddingRate(true)}
              >
                <Plus aria-hidden /> Add a rate
              </Button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

function ZoneForm({
  zoneId,
  initial,
  onClose,
}: {
  zoneId: string | null;
  initial: ZoneInput;
  onClose: () => void;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: zoneSchema,
    defaultValues: initial,
    action: (values) => zoneAction(zoneId, values),
    onDone: () => {
      toast.success(zoneId ? 'Zone saved.' : 'Zone added.');
      onClose();
      router.refresh();
    },
  });
  const cities = form.watch('cities');
  const count = splitCities(cities).length;
  const error = form.formState.errors.cities?.message;

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <TextField form={form} name="name" label="Zone name" placeholder="Punjab" />
        <TextField form={form} name="sortOrder" inputMode="numeric" label="Order" hint="Lower first." />
      </div>
      <Field
        label="Cities"
        htmlFor="zone-cities"
        hint={`One per line or separated by commas. ${count} cit${count === 1 ? 'y' : 'ies'}. A city in two zones uses the first.`}
        error={error}
      >
        <Textarea id="zone-cities" rows={5} className="min-h-32" {...form.register('cities')} />
      </Field>
      <Controller
        control={form.control}
        name="isDefault"
        render={({ field }) => (
          <Switch
            label="Use for every city no other zone lists"
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Switched on" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pending}>
          Save zone
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function RateForm({
  zoneId,
  rateId,
  initial,
  onClose,
}: {
  zoneId: string;
  rateId: string | null;
  initial: RateInput;
  onClose: () => void;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: rateSchema,
    defaultValues: initial,
    action: (values) => rateAction(zoneId, rateId, values),
    onDone: () => {
      toast.success(rateId ? 'Rate saved.' : 'Rate added.');
      onClose();
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField form={form} name="name" label="Name" />
        <TextField form={form} name="price" inputMode="decimal" label="Price (Rs)" />
        <TextField
          form={form}
          name="maxWeight"
          inputMode="decimal"
          label="Covers up to (kg)"
          hint="Empty for any weight."
        />
        <TextField
          form={form}
          name="extraKg"
          inputMode="decimal"
          label="Each extra kg (Rs)"
          hint="Empty: heavier parcels can't use it."
        />
        <TextField
          form={form}
          name="minOrder"
          inputMode="decimal"
          label="Only for orders from (Rs)"
          hint="Optional, for value bands."
        />
        <TextField form={form} name="freeAbove" inputMode="decimal" label="Free from (Rs)" hint="Optional." />
        <TextField form={form} name="minDays" inputMode="numeric" label="Fastest (days)" />
        <TextField form={form} name="maxDays" inputMode="numeric" label="Slowest (days)" />
      </div>
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Switched on" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pending}>
          Save rate
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function StandardZones({ missing }: { missing: boolean }) {
  const router = useRouter();
  const [city, setCity] = useState('');
  const [pending, start] = useTransition();
  if (!missing) return null;
  return (
    <div className="grid gap-3 rounded-card border border-dashed border-line-strong p-4">
      <p className="type-small">
        Add the usual Pakistan zones (same city, Punjab, Islamabad, Sindh, KPK, Balochistan, GB and AJK,
        remote areas) with their city lists and example rates. They start switched off, so you can check the
        prices first.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="The shop's city" htmlFor="store-city" className="w-full sm:w-64">
          <select
            id="store-city"
            className={cn(controlClasses, 'h-10 px-3 type-body')}
            value={city}
            onChange={(event) => setCity(event.target.value)}
          >
            <option value="">Choose a city</option>
            {Object.entries(PROVINCES).map(([province, cities]) => (
              <optgroup key={province} label={province}>
                {cities.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </Field>
        <Button
          size="sm"
          disabled={!city}
          loading={pending}
          onClick={() =>
            start(async () => {
              const result = await standardZonesAction(city);
              if (!result.ok) return toast.error(result.message);
              toast.success(
                result.added.length ? `Added ${result.added.length} zones.` : 'Those zones already exist.',
              );
              router.refresh();
            })
          }
        >
          Add the zones
        </Button>
      </div>
    </div>
  );
}

export function CommerceForm({ initial }: { initial: CommerceInput }) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: commerceSchema,
    defaultValues: initial,
    action: commerceAction,
    onDone: (current) => {
      current.reset(current.getValues());
      toast.success('Saved.');
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          form={form}
          name="codFee"
          inputMode="decimal"
          label="COD fee (Rs)"
          hint="Added to courier orders paid in cash. 0 for none."
        />
        <TextField
          form={form}
          name="maxCod"
          inputMode="decimal"
          label="Largest COD order (Rs)"
          hint="Empty for no limit."
        />
        <TextField
          form={form}
          name="defaultItemGrams"
          inputMode="numeric"
          label="Weight of items with none (g)"
          hint="Used to price their delivery."
        />
      </div>
      <Controller
        control={form.control}
        name="pickupEnabled"
        render={({ field }) => (
          <Switch
            label="Offer store pickup at checkout"
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <Button
        type="submit"
        size="sm"
        loading={pending}
        disabled={!form.formState.isDirty}
        className="justify-self-start"
      >
        Save
      </Button>
    </form>
  );
}
