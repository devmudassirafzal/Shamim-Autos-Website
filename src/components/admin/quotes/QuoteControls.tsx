'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useWatch } from 'react-hook-form';
import {
  quoteNoteAction,
  quoteOrderAction,
  quoteReplyAction,
  quoteStatusAction,
} from '@/actions/admin-quotes';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';
import { controlClasses, Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { CITY_OPTIONS, OTHER_CITY } from '@/config/cities';
import type { QuoteStatus } from '@/generated/prisma/enums';
import { useActionForm } from '@/hooks/use-action-form';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { quoteOrderSchema, quoteReplySchema } from '@/schemas/admin-quotes';

const ProofViewer = dynamic(() => import('@/components/admin/orders/ProofViewer'), { ssr: false });

export function QuotePhotos({ ids }: { ids: string[] }) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {ids.map((imageId, index) => (
        <li key={imageId}>
          <Dialog open={open === index} onOpenChange={(value) => setOpen(value ? index : null)}>
            <DialogTrigger asChild>
              <button
                type="button"
                aria-label={`Open photo ${index + 1}`}
                className="block aspect-square w-full overflow-hidden rounded-card border border-line bg-carbon focus-visible:border-accent-ink focus-visible:outline-none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a private file streamed to staff */}
                <img
                  src={`/admin/files/quote/${imageId}`}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover transition-transform duration-base hover:scale-105 motion-reduce:transition-none"
                />
              </button>
            </DialogTrigger>
            {open === index && (
              <ProofViewer
                src={`/admin/files/quote/${imageId}`}
                label={`Photo ${index + 1} of ${ids.length}`}
              />
            )}
          </Dialog>
        </li>
      ))}
    </ul>
  );
}

export function QuoteReplyForm({
  quoteId,
  price,
  message,
  whatsapp,
  hasEmail,
}: {
  quoteId: string;
  price: string;
  message: string;
  whatsapp: string | null;
  hasEmail: boolean;
}) {
  const router = useRouter();
  const [sent, setSent] = useState<string | null>(null);
  const {
    form,
    submit,
    message: problem,
    pending,
  } = useActionForm({
    schema: quoteReplySchema,
    defaultValues: { price, message },
    action: (values) => quoteReplyAction(quoteId, values),
    onDone: (_, result) => {
      toast.success(result.emailed ? 'Price saved and emailed.' : 'Price saved.');
      setSent(result.whatsapp);
      router.refresh();
    },
  });
  const link = sent ?? whatsapp;
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <TextField form={form} name="price" label="Price (Rs)" inputMode="decimal" className="sm:max-w-xs" />
      <Field
        label="Message"
        htmlFor="quote-message"
        hint={
          hasEmail
            ? 'Emailed to the customer and put in the WhatsApp text.'
            : 'Put in the WhatsApp text. They gave no email.'
        }
        error={form.formState.errors.message?.message}
      >
        <Textarea
          id="quote-message"
          rows={4}
          className="min-h-28"
          placeholder="We can make both bushes in hardened steel. Ready in 3 working days."
          {...form.register('message')}
        />
      </Field>
      {problem && <FormMessage>{problem}</FormMessage>}
      <Button type="submit" loading={pending} className="justify-self-start">
        {whatsapp ? 'Update and send again' : 'Send price'}
      </Button>
      {link && (
        <div className="grid gap-2 rounded-card border border-line p-3">
          <p className="type-small">Send the price on WhatsApp too:</p>
          <WhatsAppButton href={link} size="sm" className="justify-self-start">
            Send on WhatsApp
          </WhatsAppButton>
        </div>
      )}
    </form>
  );
}

const STATUS_ACTIONS: { to: QuoteStatus; label: string }[] = [
  { to: 'IN_REVIEW', label: 'Looking into it' },
  { to: 'ACCEPTED', label: 'Customer accepted' },
  { to: 'DECLINED', label: 'Customer declined' },
  { to: 'CLOSED', label: 'Close' },
];

export function QuoteStatusButtons({ quoteId, status }: { quoteId: string; status: QuoteStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<QuoteStatus | null>(null);
  return (
    <div className="flex flex-wrap gap-2">
      {STATUS_ACTIONS.filter((item) => item.to !== status).map((item) => (
        <Button
          key={item.to}
          size="sm"
          variant="secondary"
          loading={pending && busy === item.to}
          onClick={() => {
            setBusy(item.to);
            start(async () => {
              const result = await quoteStatusAction(quoteId, item.to);
              if (result.ok) {
                toast.success('Status saved.');
                router.refresh();
              } else toast.error(result.message);
            });
          }}
        >
          {item.label}
        </Button>
      ))}
    </div>
  );
}

export function QuoteNote({ quoteId, note }: { quoteId: string; note: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [value, setValue] = useState(note);
  const [error, setError] = useState<string>();
  return (
    <form
      noValidate
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await quoteNoteAction(quoteId, value);
          if (!result.ok) {
            setError(result.fields?.staffNote ?? result.message);
            return;
          }
          setError(undefined);
          toast.success('Note saved.');
          router.refresh();
        });
      }}
    >
      <Field label="Staff note" htmlFor="quote-note" hint="Only staff see this." error={error}>
        <Textarea
          id="quote-note"
          rows={3}
          maxLength={2000}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="min-h-24"
        />
      </Field>
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        loading={pending}
        disabled={value === note}
        className="justify-self-start"
      >
        Save note
      </Button>
    </form>
  );
}

const PAYMENTS = [
  { value: 'COD', label: 'Cash (on delivery or at pickup)' },
  { value: 'JAZZCASH', label: 'JazzCash' },
  { value: 'EASYPAISA', label: 'EasyPaisa' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
] as const;

export function QuoteOrderForm({
  quoteId,
  itemName,
  price,
}: {
  quoteId: string;
  itemName: string;
  price: string;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: quoteOrderSchema,
    defaultValues: {
      itemName,
      price,
      delivery: 'PICKUP',
      city: '',
      address: '',
      shipping: '',
      payment: 'COD',
    },
    action: (values) => quoteOrderAction(quoteId, values),
    onDone: (_, result) => {
      toast.success(`Order ${result.number} made.`);
      router.push(`/admin/orders/${result.id}`);
    },
  });
  const delivery = useWatch({ control: form.control, name: 'delivery' });
  const error = (name: 'city' | 'address') => form.formState.errors[name]?.message;
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField form={form} name="itemName" label="Item on the order" />
        <TextField form={form} name="price" label="Price (Rs)" inputMode="decimal" />
        <Field label="Delivery" htmlFor="qo-delivery">
          <select id="qo-delivery" className={cn(controlClasses, 'h-11 px-3')} {...form.register('delivery')}>
            <option value="PICKUP">Collects from the shop</option>
            <option value="COURIER">By courier</option>
          </select>
        </Field>
        <Field label="Payment" htmlFor="qo-payment">
          <select id="qo-payment" className={cn(controlClasses, 'h-11 px-3')} {...form.register('payment')}>
            {PAYMENTS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        {delivery === 'COURIER' && (
          <>
            <Field label="City" htmlFor="qo-city" error={error('city')}>
              <select
                id="qo-city"
                aria-invalid={error('city') ? true : undefined}
                className={cn(controlClasses, 'h-11 px-3')}
                {...form.register('city')}
              >
                <option value="">Choose a city</option>
                {CITY_OPTIONS.filter((item) => item.value !== OTHER_CITY).map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>
            <TextField
              form={form}
              name="shipping"
              label="Delivery charge (Rs, optional)"
              inputMode="decimal"
            />
            <Field label="Address" htmlFor="qo-address" error={error('address')} className="sm:col-span-2">
              <Textarea id="qo-address" rows={2} className="min-h-20" {...form.register('address')} />
            </Field>
          </>
        )}
      </div>
      {message && <FormMessage>{message}</FormMessage>}
      <Button type="submit" loading={pending} className="justify-self-start">
        Make the order
      </Button>
    </form>
  );
}
