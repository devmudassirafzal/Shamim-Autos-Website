'use client';

import { type SubmitEvent, useState, useTransition } from 'react';
import { trackOrderAction } from '@/actions/orders';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { CopyRow } from '@/components/ui/copy-row';
import { Field, Input } from '@/components/ui/field';
import { whatsappLink } from '@/config/site';
import { fieldErrors, OFFLINE } from '@/lib/action-result';
import { daysText, STATUS_LABEL } from '@/lib/order-status';
import { trackSchema } from '@/schemas/checkout';
import type { Tracked } from '@/server/order-view';
import { PaymentProof } from './PaymentProof';
import { Timeline } from './Timeline';

const FINISHED = ['DELIVERED', 'CANCELLED', 'RETURNED'];

export function TrackForm({ initialNumber }: { initialNumber: string }) {
  const [order, setOrder] = useState<Tracked | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const checked = trackSchema.safeParse(values);
    setMessage(undefined);
    setFields(checked.success ? {} : fieldErrors(checked.error));
    if (!checked.success) return;
    startTransition(async () => {
      try {
        const result = await trackOrderAction(values);
        setOrder(result.ok ? result.order : null);
        if (!result.ok) setMessage(result.message);
      } catch {
        setMessage(OFFLINE);
      }
    });
  };

  return (
    <div className="grid gap-8">
      <form
        onSubmit={submit}
        noValidate
        className="grid items-start gap-4 rounded-card border border-line bg-surface p-5 sm:grid-cols-2 sm:p-6"
      >
        <Field label="Order number" htmlFor="track-number" error={fields.number}>
          <Input
            id="track-number"
            name="number"
            defaultValue={initialNumber}
            placeholder="SA-2026-000123"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={Boolean(fields.number) || undefined}
            aria-describedby={fields.number ? 'track-number-note' : undefined}
            className="font-mono"
          />
        </Field>
        <Field label="Mobile number" htmlFor="track-phone" error={fields.phone}>
          <Input
            id="track-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="03XX XXXXXXX"
            aria-invalid={Boolean(fields.phone) || undefined}
            aria-describedby={fields.phone ? 'track-phone-note' : undefined}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <Button type="submit" loading={pending}>
            Track order
          </Button>
          {message && (
            <p role="alert" className="text-danger-ink type-body">
              {message}
            </p>
          )}
        </div>
      </form>

      {order ? (
        <section
          aria-labelledby="tracked"
          className="grid gap-6 rounded-card border border-line bg-surface p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3" role="status">
            <h2 id="tracked" className="font-mono text-2xl font-bold">
              {order.number}
            </h2>
            <p className="font-medium text-accent-ink">{STATUS_LABEL[order.status]}</p>
          </div>
          {order.payment && (
            <PaymentProof
              number={order.number}
              accessKey={order.payment.key}
              method={order.paymentMethod}
              total={order.payment.totalPaisa}
              accounts={order.payment.accounts}
              rejectReason={order.paymentStatus === 'REJECTED' ? (order.payment.rejectReason ?? '') : null}
            />
          )}
          <Timeline key={order.number + order.status} order={order} />
          {order.trackingNumber && (
            <div className="grid gap-2 sm:grid-cols-2">
              <CopyRow label="Courier" value={order.courier ?? ''} />
              <CopyRow label="Tracking number" value={order.trackingNumber} />
            </div>
          )}
          {order.minDays !== null && order.maxDays !== null && !FINISHED.includes(order.status) && (
            <p className="text-muted type-body">
              Delivery takes about {daysText(order.minDays, order.maxDays)} from the day you ordered.
            </p>
          )}
          <WhatsAppButton
            className="justify-self-start"
            href={whatsappLink(`Hi Shamim Autos, I need help with my order ${order.number}.`)}
          >
            Get help with this order
          </WhatsAppButton>
        </section>
      ) : (
        <p className="text-muted type-body">
          Lost your order number?{' '}
          <a
            href={whatsappLink('Hi Shamim Autos, I lost my order number. Can you help me?')}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-ink underline underline-offset-4"
          >
            Ask us on WhatsApp
          </a>
        </p>
      )}
    </div>
  );
}
