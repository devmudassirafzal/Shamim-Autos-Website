'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState, useTransition } from 'react';
import {
  addNoteAction,
  changeStatusAction,
  refundAction,
  updateTrackingAction,
} from '@/actions/admin-orders';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { Field, Input, Textarea } from '@/components/ui/field';
import { formatPaisa, rupeesInput } from '@/lib/money';
import { type OrderStatus, STATUS_LABEL } from '@/lib/order-status';
import { toast } from '@/lib/toast';

/** Couriers that work across Pakistan, offered as suggestions. Any name can be typed. */
const COURIERS = ['TCS', 'Leopards', 'M&P', 'Trax', 'PostEx', 'Call Courier', 'BlueEx', 'Pakistan Post'];

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Confirm order',
  PACKED: 'Mark as packed',
  SHIPPED: 'Mark as shipped',
  READY_FOR_PICKUP: 'Ready for pickup',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel order',
  RETURNED: 'Record a return',
};

function WhatsAppReady({ href }: { href: string | null }) {
  if (!href) return null;
  return (
    <div className="grid gap-2 rounded-card border border-accent-ink/40 bg-neon/5 p-3">
      <p className="type-small">The customer was emailed. Send the same update on WhatsApp:</p>
      <WhatsAppButton href={href} size="sm" className="justify-self-start">
        Send on WhatsApp
      </WhatsAppButton>
    </div>
  );
}

export function StatusChanger({
  orderId,
  next,
  whatsapp,
}: {
  orderId: string;
  next: OrderStatus[];
  /** Message for the current status, so staff can resend it at any time. */
  whatsapp: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [chosen, setChosen] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState('');
  const [courier, setCourier] = useState('');
  const [tracking, setTracking] = useState('');
  const [restock, setRestock] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<string | null>(null);

  const needsForm = (status: OrderStatus) =>
    status === 'SHIPPED' || status === 'CANCELLED' || status === 'RETURNED';

  const run = (to: OrderStatus) =>
    start(async () => {
      setErrors({});
      const result = await changeStatusAction(orderId, {
        to,
        note: note || undefined,
        courier: courier || undefined,
        trackingNumber: tracking || undefined,
        restock,
      });
      if (!result.ok) {
        setErrors(result.fields ?? { form: result.message });
        return;
      }
      toast.success(`Order moved to "${STATUS_LABEL[to]}".`);
      setChosen(null);
      setNote('');
      setSent(result.whatsapp);
      router.refresh();
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (chosen) run(chosen);
  };

  if (!next.length)
    return (
      <div className="grid gap-3">
        <p className="text-muted type-small">This order is closed. Its status cannot change any more.</p>
        <WhatsAppReady href={sent ?? whatsapp} />
      </div>
    );

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {next.map((status) => (
          <Button
            key={status}
            size="sm"
            variant={status === 'CANCELLED' || status === 'RETURNED' ? 'secondary' : 'primary'}
            loading={pending && chosen === status}
            aria-pressed={chosen === status}
            onClick={() => {
              setErrors({});
              if (needsForm(status)) setChosen(chosen === status ? null : status);
              else {
                setChosen(status);
                run(status);
              }
            }}
          >
            {ACTION_LABEL[status] ?? STATUS_LABEL[status]}
          </Button>
        ))}
      </div>

      {chosen && needsForm(chosen) && (
        <form onSubmit={submit} noValidate className="grid gap-3 rounded-card border border-line p-3">
          {chosen === 'SHIPPED' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Courier" htmlFor="ship-courier" error={errors.courier}>
                <Input
                  id="ship-courier"
                  list="couriers"
                  value={courier}
                  onChange={(event) => setCourier(event.target.value)}
                  aria-invalid={errors.courier ? true : undefined}
                  className="h-11"
                  autoFocus
                />
                <datalist id="couriers">
                  {COURIERS.map((name) => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </Field>
              <Field label="Tracking number" htmlFor="ship-tracking" error={errors.trackingNumber}>
                <Input
                  id="ship-tracking"
                  value={tracking}
                  onChange={(event) => setTracking(event.target.value)}
                  aria-invalid={errors.trackingNumber ? true : undefined}
                  className="h-11 font-mono"
                />
              </Field>
            </div>
          )}
          {chosen === 'RETURNED' && (
            <Checkbox
              label="Put the items back in stock (untick if they came back damaged)"
              checked={restock}
              onCheckedChange={(value) => setRestock(value === true)}
            />
          )}
          <Field
            label={chosen === 'SHIPPED' ? 'Note (optional)' : 'Reason'}
            htmlFor="status-note"
            hint={
              chosen === 'CANCELLED'
                ? 'Kept in the order history. The items go back in stock.'
                : 'Kept in the order history.'
            }
            error={errors.note}
          >
            <Textarea
              id="status-note"
              rows={2}
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              className="min-h-20"
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              size="sm"
              loading={pending}
              variant={chosen === 'CANCELLED' ? 'danger' : 'primary'}
            >
              {ACTION_LABEL[chosen]}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setChosen(null)}>
              Back
            </Button>
          </div>
        </form>
      )}
      {errors.form && (
        <p role="alert" className="text-danger-ink type-small">
          {errors.form}
        </p>
      )}
      <WhatsAppReady href={sent} />
      {!sent && whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener"
          className="justify-self-start text-accent-ink underline underline-offset-4 type-small"
        >
          Message the customer on WhatsApp about this status
        </a>
      )}
    </div>
  );
}

export function NoteForm({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [body, setBody] = useState('');
  const [error, setError] = useState<string>();

  return (
    <form
      noValidate
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await addNoteAction(orderId, body);
          if (!result.ok) {
            setError(result.fields?.body ?? result.message);
            return;
          }
          setBody('');
          setError(undefined);
          router.refresh();
        });
      }}
    >
      <Field label="Add a note for staff" htmlFor="order-note" error={error}>
        <Textarea
          id="order-note"
          rows={2}
          value={body}
          maxLength={2000}
          onChange={(event) => setBody(event.target.value)}
          className="min-h-20"
        />
      </Field>
      <Button type="submit" size="sm" variant="secondary" loading={pending} className="justify-self-start">
        Save note
      </Button>
    </form>
  );
}

export function TrackingForm({
  orderId,
  courier,
  trackingNumber,
}: {
  orderId: string;
  courier: string;
  trackingNumber: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ courier, trackingNumber });
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!open)
    return (
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} className="justify-self-start">
        Correct courier or tracking number
      </Button>
    );

  return (
    <form
      noValidate
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await updateTrackingAction(orderId, values);
          if (!result.ok) {
            setErrors(result.fields ?? { courier: result.message });
            return;
          }
          toast.success('Tracking details saved.');
          setOpen(false);
          router.refresh();
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Courier" htmlFor="fix-courier" error={errors.courier}>
          <Input
            id="fix-courier"
            className="h-11"
            value={values.courier}
            onChange={(event) => setValues({ ...values, courier: event.target.value })}
          />
        </Field>
        <Field label="Tracking number" htmlFor="fix-tracking" error={errors.trackingNumber}>
          <Input
            id="fix-tracking"
            className="h-11 font-mono"
            value={values.trackingNumber}
            onChange={(event) => setValues({ ...values, trackingNumber: event.target.value })}
          />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pending}>
          Save
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Back
        </Button>
      </div>
    </form>
  );
}

export function RefundForm({ orderId, left }: { orderId: string; left: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [amount, setAmount] = useState(rupeesInput(left));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState<string | null>(null);

  return (
    <form
      noValidate
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await refundAction(orderId, { amount, note });
          if (!result.ok) {
            setErrors(result.fields ?? { amount: result.message });
            return;
          }
          toast.success('Refund recorded. The customer has been emailed.');
          setSent(result.whatsapp);
          router.refresh();
        });
      }}
    >
      <p className="text-muted type-small">
        Send the money back by bank, wallet or cash first, then record it here. Up to {formatPaisa(left)} is
        left to refund.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Amount refunded (Rs)" htmlFor="refund-amount" error={errors.amount}>
          <Input
            id="refund-amount"
            inputMode="decimal"
            className="h-11"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={errors.amount ? true : undefined}
          />
        </Field>
        <Field label="How it was sent (optional)" htmlFor="refund-note" error={errors.note}>
          <Input
            id="refund-note"
            className="h-11"
            placeholder="EasyPaisa to 0300…, transaction ID"
            value={note}
            maxLength={300}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </div>
      <Button type="submit" size="sm" loading={pending} className="justify-self-start">
        Record refund
      </Button>
      <WhatsAppReady href={sent} />
    </form>
  );
}
