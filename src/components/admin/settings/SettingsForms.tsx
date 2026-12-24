'use client';

import { RotateCcw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { Controller } from 'react-hook-form';
import { alertSettingsAction, storeSettingsAction, templatesAction } from '@/actions/admin-settings';
import { useUnsavedGuard } from '@/components/admin/useUnsavedGuard';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { WHATSAPP_EVENTS, WHATSAPP_SERVICE } from '@/lib/order-messages';
import { toast } from '@/lib/toast';
import {
  type AlertsInput,
  alertsSchema,
  type StoreInput,
  storeSchema,
  TEMPLATE_KEYS,
  type TemplatesInput,
  templatesSchema,
} from '@/schemas/admin-settings';

const Group = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => (
  <fieldset className="grid gap-4 border-t border-line pt-6 first:border-0 first:pt-0">
    <legend className="contents">
      <span className="type-h4">{title}</span>
    </legend>
    {text && <p className="-mt-2 text-muted type-small">{text}</p>}
    {children}
  </fieldset>
);

function useSaved(message: string) {
  const router = useRouter();
  return (current: { reset: (values: never) => void; getValues: () => unknown }) => {
    current.reset(current.getValues() as never);
    toast.success(message);
    router.refresh();
  };
}

export function StoreForm({ initial }: { initial: StoreInput }) {
  const done = useSaved('Store details saved.');
  const { form, submit, message, pending } = useActionForm({
    schema: storeSchema,
    defaultValues: initial,
    action: storeSettingsAction,
    onDone: done,
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  const error = (name: keyof StoreInput) => form.formState.errors[name]?.message;
  const maintenance = form.watch('maintenance');

  return (
    <form noValidate onSubmit={submit} className="grid gap-6">
      <Group title="Shop" text="Shown in the footer, at checkout for store pickup and in booking emails.">
        <TextField form={form} name="address" label="Address" placeholder="Shop 12, Main Bazaar, Lahore" />
        <TextField
          form={form}
          name="mapUrl"
          label="Map link"
          hint="From Google Maps: Share, then Copy link. The address in the footer opens it."
        />
        <Field
          label="Opening hours"
          htmlFor="store-hours"
          hint="One line each, like “Mon to Sat: 10 am to 9 pm”."
          error={error('openingHours')}
        >
          <Textarea id="store-hours" rows={3} className="min-h-20" {...form.register('openingHours')} />
        </Field>
        <Field
          label="More phone numbers"
          htmlFor="store-phones"
          hint="One per line, shown below the main number. The main number and WhatsApp (0333-6021857) are part of the site's code."
          error={error('phones')}
        >
          <Textarea id="store-phones" rows={2} className="min-h-16" {...form.register('phones')} />
        </Field>
        <TextField
          form={form}
          name="email"
          type="email"
          label="Email"
          hint="Shown in the footer. Optional."
        />
      </Group>

      <Group title="Social links" text="Full links to your pages. Empty ones are hidden.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField form={form} name="facebook" label="Facebook" placeholder="https://facebook.com/…" />
          <TextField form={form} name="instagram" label="Instagram" placeholder="https://instagram.com/…" />
          <TextField form={form} name="tiktok" label="TikTok" placeholder="https://tiktok.com/@…" />
          <TextField form={form} name="youtube" label="YouTube" placeholder="https://youtube.com/@…" />
        </div>
      </Group>

      <Group title="Search engines" text="Used on pages that do not set their own title and description.">
        <TextField form={form} name="seoTitle" label="Site title" hint="Up to 70 characters." />
        <Field
          label="Site description"
          htmlFor="store-seo"
          hint="Up to 170 characters."
          error={error('seoDescription')}
        >
          <Textarea id="store-seo" rows={3} className="min-h-20" {...form.register('seoDescription')} />
        </Field>
      </Group>

      <Group title="Analytics" text="Leave empty to load no tracking at all.">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            form={form}
            name="ga4Id"
            label="Google Analytics 4 ID"
            placeholder="G-ABC123XYZ"
            spellCheck={false}
          />
          <TextField
            form={form}
            name="metaPixelId"
            label="Meta Pixel ID"
            placeholder="123456789012345"
            inputMode="numeric"
          />
        </div>
      </Group>

      <Group
        title="Maintenance mode"
        text="Hides every store page behind a short notice and stops online orders and bookings. The admin keeps working."
      >
        <Controller
          control={form.control}
          name="maintenance"
          render={({ field }) => (
            <Switch
              label="Show the maintenance notice"
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
        {maintenance && (
          <Field label="Notice" htmlFor="store-maintenance" error={error('maintenanceMessage')}>
            <Textarea
              id="store-maintenance"
              rows={2}
              className="min-h-16"
              placeholder="We are updating the website and will be back shortly. You can still order on WhatsApp."
              {...form.register('maintenanceMessage')}
            />
          </Field>
        )}
      </Group>

      {message && <FormMessage>{message}</FormMessage>}
      <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <Button type="submit" loading={pending} disabled={!form.formState.isDirty}>
          Save store details
        </Button>
      </div>
    </form>
  );
}

const ALERTS: { name: Exclude<keyof AlertsInput, 'staffEmail'>; label: string }[] = [
  { name: 'order', label: 'New order' },
  { name: 'payment', label: 'Payment screenshot to check' },
  { name: 'booking', label: 'New, moved or cancelled booking' },
  { name: 'quote', label: 'New quote request' },
  { name: 'lowStock', label: 'Item reaches its low-stock level' },
];

export function AlertsForm({ initial }: { initial: AlertsInput }) {
  const done = useSaved('Alert settings saved.');
  const { form, submit, message, pending } = useActionForm({
    schema: alertsSchema,
    defaultValues: initial,
    action: alertSettingsAction,
    onDone: done,
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <TextField
        form={form}
        name="staffEmail"
        type="email"
        label="Send alerts to"
        hint="Empty sends them to every active owner account."
      />
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium type-small">Email me about</legend>
        {ALERTS.map(({ name, label }) => (
          <Controller
            key={name}
            control={form.control}
            name={name}
            render={({ field }) => (
              <Switch label={label} checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        ))}
      </fieldset>
      <p className="text-muted type-small">The bell at the top of the admin shows every alert either way.</p>
      {message && <FormMessage>{message}</FormMessage>}
      <Button
        type="submit"
        size="sm"
        loading={pending}
        disabled={!form.formState.isDirty}
        className="justify-self-start"
      >
        Save alerts
      </Button>
    </form>
  );
}

const DEFAULTS: Record<string, string> = { ...WHATSAPP_EVENTS, ...WHATSAPP_SERVICE };

const TEMPLATE_LABEL: Record<(typeof TEMPLATE_KEYS)[number], [string, string]> = {
  placed: ['Order placed', '{name} {number} {total} {payment} {link}'],
  paymentVerified: ['Payment received', '{name} {number} {total} {link}'],
  paymentRejected: ['Payment not matched', '{name} {number} {link}'],
  confirmed: ['Order confirmed', '{name} {number} {link}'],
  packed: ['Order packed', '{name} {number} {link}'],
  shipped: ['Order shipped', '{name} {number} {courier} {tracking} {link}'],
  readyForPickup: ['Ready to collect', '{name} {number} {link}'],
  delivered: ['Order delivered', '{name} {number} {link}'],
  cancelled: ['Order cancelled', '{name} {number} {link}'],
  returned: ['Return received', '{name} {number} {link}'],
  refunded: ['Refund sent', '{name} {number} {refund} {link}'],
  bookingConfirmed: ['Booking confirmed', '{name} {service} {reference} {time} {link}'],
  bookingCancelled: ['Booking cancelled', '{name} {service} {reference} {time}'],
  bookingCompleted: ['Booking completed', '{name} {service}'],
  bookingNoShow: ['Missed booking', '{name} {service} {time}'],
  quoteReply: ['Quote reply', '{name} {reference} {message} {price}'],
};

export function TemplatesForm({ initial }: { initial: TemplatesInput }) {
  const done = useSaved('Messages saved.');
  const { form, submit, message, pending } = useActionForm({
    schema: templatesSchema,
    defaultValues: initial,
    action: templatesAction,
    onDone: done,
  });
  useUnsavedGuard(form.formState.isDirty && !pending);
  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      <p className="text-muted type-small">
        Words in curly brackets are filled in for each customer. Use only the ones listed under each message.
      </p>
      {TEMPLATE_KEYS.map((key) => {
        const [label, words] = TEMPLATE_LABEL[key];
        const id = `template-${key}`;
        const changed = form.watch(key) !== DEFAULTS[key];
        return (
          <Field
            key={key}
            label={label}
            htmlFor={id}
            hint={`Can use ${words}`}
            error={form.formState.errors[key]?.message}
          >
            <Textarea id={id} rows={3} className="min-h-20" {...form.register(key)} />
            {changed && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="justify-self-start"
                onClick={() =>
                  form.setValue(key, DEFAULTS[key] ?? '', { shouldDirty: true, shouldValidate: true })
                }
              >
                <RotateCcw aria-hidden /> Use the standard message
              </Button>
            )}
          </Field>
        );
      })}
      {message && <FormMessage>{message}</FormMessage>}
      <div className="sticky bottom-0 -mx-4 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <Button type="submit" loading={pending} disabled={!form.formState.isDirty}>
          Save messages
        </Button>
      </div>
    </form>
  );
}
