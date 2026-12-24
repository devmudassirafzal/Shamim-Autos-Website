'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { bookingNoteAction, bookingStatusAction } from '@/actions/admin-bookings';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';
import type { BookingStatus } from '@/generated/prisma/enums';
import { STAFF_BOOKING_STATUS } from '@/lib/booking-status';
import { toast } from '@/lib/toast';

const ACTION: Record<BookingStatus, string> = {
  REQUESTED: 'Back to new',
  CONFIRMED: 'Confirm',
  IN_PROGRESS: 'Start work',
  COMPLETED: 'Mark completed',
  CANCELLED: 'Cancel booking',
  NO_SHOW: 'Mark no-show',
};

export function BookingStatusButtons({
  bookingId,
  next,
  whatsapp,
}: {
  bookingId: string;
  next: BookingStatus[];
  whatsapp: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<BookingStatus | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string>();

  const run = (to: BookingStatus) => {
    setBusy(to);
    setError(undefined);
    start(async () => {
      const result = await bookingStatusAction(bookingId, to);
      setConfirming(false);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success(`Booking marked "${STAFF_BOOKING_STATUS[to]}".`);
      setSent(result.whatsapp);
      router.refresh();
    });
  };

  const link = sent ?? whatsapp;
  return (
    <div className="grid gap-3">
      {next.length ? (
        <div className="flex flex-wrap gap-2">
          {next.map((status) =>
            status === 'CANCELLED' ? (
              confirming ? (
                <span key={status} className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    loading={pending && busy === status}
                    onClick={() => run(status)}
                  >
                    Yes, cancel it
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                    Keep it
                  </Button>
                </span>
              ) : (
                <Button key={status} size="sm" variant="secondary" onClick={() => setConfirming(true)}>
                  {ACTION[status]}
                </Button>
              )
            ) : (
              <Button
                key={status}
                size="sm"
                variant={status === 'NO_SHOW' ? 'secondary' : 'primary'}
                loading={pending && busy === status}
                onClick={() => run(status)}
              >
                {ACTION[status]}
              </Button>
            ),
          )}
        </div>
      ) : (
        <p className="text-muted type-small">This booking is finished. Its status cannot change any more.</p>
      )}
      {confirming && (
        <p className="text-muted type-small">The time becomes free again and the customer is emailed.</p>
      )}
      {error && (
        <p role="alert" className="text-danger-ink type-small">
          {error}
        </p>
      )}
      {link && (
        <div className="grid gap-2 rounded-card border border-line p-3">
          <p className="type-small">
            {sent
              ? 'Saved. Send the customer the same update on WhatsApp:'
              : 'Message the customer on WhatsApp:'}
          </p>
          <WhatsAppButton href={link} size="sm" className="justify-self-start">
            Send on WhatsApp
          </WhatsAppButton>
        </div>
      )}
    </div>
  );
}

export function BookingNote({ bookingId, note }: { bookingId: string; note: string }) {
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
          const result = await bookingNoteAction(bookingId, value);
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
      <Field label="Staff note" htmlFor="booking-note" hint="Only staff see this." error={error}>
        <Textarea
          id="booking-note"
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
