'use client';

import { House, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { deleteAddress, saveAddress } from '@/actions/account';
import type { SavedAddress } from '@/components/checkout/CheckoutView';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Combobox } from '@/components/ui/combobox';
import { Field } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { CITY_OPTIONS, cityFields, OTHER_CITY } from '@/config/cities';
import { useActionForm } from '@/hooks/use-action-form';
import { OFFLINE } from '@/lib/action-result';
import { formatMobile } from '@/lib/phone';
import { savedAddressSchema } from '@/schemas/account';
import { DefaultTag } from './DefaultTag';

type Person = { name: string; phone: string };

export function AddressBook({ addresses, person }: { addresses: SavedAddress[]; person: Person }) {
  /** The address being edited, `new`, or nothing. */
  const [editing, setEditing] = useState<string | null>(addresses.length ? null : 'new');
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();
  const close = () => setEditing(null);

  const remove = (id: string) =>
    startTransition(async () => {
      const result = await deleteAddress(id).catch(() => ({ ok: false, message: OFFLINE }) as const);
      setMessage(result.ok ? undefined : result.message);
    });

  return (
    <div className="grid gap-4">
      {message && <FormMessage>{message}</FormMessage>}
      <ul className="grid gap-3">
        {addresses.map((address) => (
          <li key={address.id}>
            {editing === address.id ? (
              <AddressForm address={address} person={person} onClose={close} />
            ) : (
              <div className="flex flex-wrap items-start gap-4 rounded-card border border-line bg-surface p-5">
                <House className="mt-1 size-5 shrink-0 text-accent-ink" aria-hidden />
                <div className="grid min-w-0 grow basis-56 gap-0.5">
                  <p className="flex flex-wrap items-center gap-2 type-h4">
                    {address.label || address.city} {address.isDefault && <DefaultTag />}
                  </p>
                  <p className="wrap-anywhere text-muted type-body">
                    {address.recipient}, {formatMobile(address.phone)}
                  </p>
                  <p className="wrap-anywhere text-muted type-body">
                    {[address.line1, address.landmark && `near ${address.landmark}`, address.city]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit address ${address.line1}`}
                    onClick={() => setEditing(address.id)}
                  >
                    <Pencil aria-hidden /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    aria-label={`Remove address ${address.line1}`}
                    onClick={() => remove(address.id)}
                  >
                    <Trash2 aria-hidden /> Remove
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === 'new' ? (
        <AddressForm person={person} onClose={close} />
      ) : (
        <Button variant="secondary" className="justify-self-start" onClick={() => setEditing('new')}>
          <Plus aria-hidden /> Add an address
        </Button>
      )}
    </div>
  );
}

function AddressForm({
  address,
  person,
  onClose,
}: {
  address?: SavedAddress;
  person: Person;
  onClose: () => void;
}) {
  const { form, submit, message, pending } = useActionForm({
    schema: savedAddressSchema,
    defaultValues: {
      label: address?.label ?? '',
      name: address?.recipient ?? person.name,
      phone: address?.phone ?? person.phone,
      address: address?.line1 ?? '',
      landmark: address?.landmark ?? '',
      isDefault: address?.isDefault ?? false,
      ...cityFields(address?.city ?? ''),
    },
    action: (values) => saveAddress(address?.id ?? null, values),
    onDone: onClose,
  });
  const city = useWatch({ control: form.control, name: 'city' });
  const cityError = form.formState.errors.city?.message;

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid gap-5 rounded-card border border-accent-ink/50 bg-surface p-5 sm:p-6"
    >
      <h2 className="type-h3">{address ? 'Edit address' : 'New address'}</h2>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <TextField form={form} name="name" label="Full name" autoComplete="name" />
        <TextField
          form={form}
          name="phone"
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
        />
        <Field label="City" htmlFor="field-city" error={cityError}>
          <Controller
            control={form.control}
            name="city"
            render={({ field }) => (
              <Combobox
                id="field-city"
                label="City"
                options={CITY_OPTIONS}
                value={field.value}
                invalid={Boolean(cityError)}
                onValueChange={(value) => form.setValue('city', value, { shouldValidate: true })}
                placeholder="Choose your city"
                searchPlaceholder="Type your city"
                emptyText='Not in the list? Choose "Other city".'
              />
            )}
          />
        </Field>
        {city === OTHER_CITY && (
          <TextField form={form} name="town" label="Your city or town" autoComplete="address-level2" />
        )}
        <TextField
          form={form}
          name="address"
          label="Full address"
          hint="House or shop number, street, area"
          autoComplete="street-address"
          className="sm:col-span-2"
        />
        <TextField form={form} name="landmark" label="Nearest landmark (optional)" />
        <TextField
          form={form}
          name="label"
          label="Name this address (optional)"
          placeholder="Home or workshop"
        />
      </div>
      <Controller
        control={form.control}
        name="isDefault"
        render={({ field }) => (
          <Checkbox
            label="Use this address by default"
            checked={field.value}
            onCheckedChange={(value) => field.onChange(value === true)}
          />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={pending}>
          Save address
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
