'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';
import { cancelBookingAction, rescheduleBookingAction } from '@/actions/bookings';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/ui/form-message';
import { OFFLINE } from '@/lib/action-result';
import { toast } from '@/lib/toast';
import type { ChangeProps } from './BookingActions';
import { SlotPicker } from './SlotPicker';

type Props = ChangeProps & { mode: 'move' | 'cancel'; onClose: () => void };

export default function ChangeBooking({
  reference,
  bookingKey,
  service,
  startsAt: current,
  mode,
  onClose,
}: Props) {
  const router = useRouter();
  const [startsAt, setStartsAt] = useState('');
  const [message, setMessage] = useState<string>();
  const [reload, setReload] = useState(0);
  const [pending, start] = useTransition();
  const choose = useCallback((value: string) => {
    setStartsAt(value);
    setMessage(undefined);
  }, []);

  const run = (
    task: () => Promise<{ ok: boolean; message?: string; fields?: Record<string, string> }>,
    done: string,
  ) =>
    start(async () => {
      setMessage(undefined);
      try {
        const result = await task();
        if (!result.ok) {
          setMessage(result.message);
          if (result.fields?.startsAt) setReload((count) => count + 1);
          return;
        }
        toast.success(done);
        onClose();
        // Shows the page again with the change, without the first visit's "You're booked".
        const url = new URL(window.location.href);
        url.searchParams.delete('new');
        router.replace(`${url.pathname}${url.search}`, { scroll: false });
        router.refresh();
      } catch {
        setMessage(OFFLINE);
      }
    });

  if (mode === 'cancel')
    return (
      <div className="grid animate-pop-in gap-4 rounded-control border border-danger-ink/40 p-4">
        <p className="type-body">Cancel this booking? The time is given to someone else.</p>
        {message && <FormMessage>{message}</FormMessage>}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="danger"
            loading={pending}
            onClick={() => run(() => cancelBookingAction(reference, bookingKey), 'Your booking is cancelled')}
          >
            Yes, cancel it
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
            Keep my booking
          </Button>
        </div>
      </div>
    );

  return (
    <div className="grid animate-pop-in gap-5 rounded-control border border-line p-4 sm:p-5">
      <SlotPicker
        id="new-slot"
        service={service}
        value={startsAt}
        onChange={choose}
        reference={reference}
        bookingKey={bookingKey}
        current={current}
        reload={reload}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          loading={pending}
          disabled={!startsAt}
          onClick={() =>
            run(
              () => rescheduleBookingAction(reference, bookingKey, { startsAt }),
              'Your booking has its new time',
            )
          }
        >
          Move to this time
        </Button>
        <Button type="button" variant="secondary" onClick={onClose} disabled={pending}>
          Never mind
        </Button>
      </div>
    </div>
  );
}
