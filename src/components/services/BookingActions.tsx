'use client';

import { CalendarClock, X } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

const ChangeBooking = dynamic(() => import('./ChangeBooking'), { ssr: false });

export type ChangeProps = {
  reference: string;
  bookingKey?: string;
  service: string;
  cutoffHours: number;
  /** The booking's time now, as an ISO string. */
  startsAt: string;
};

/** Two buttons; the panel for moving or cancelling loads only when one is pressed. */
export function BookingActions(props: ChangeProps) {
  const [mode, setMode] = useState<'move' | 'cancel' | null>(null);
  return (
    <div className="grid gap-4">
      {props.cutoffHours > 0 && (
        <p className="text-muted type-body">
          You can move or cancel it here until {props.cutoffHours} hours before it starts.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant={mode === 'move' ? 'primary' : 'secondary'}
          aria-expanded={mode === 'move'}
          onClick={() => setMode(mode === 'move' ? null : 'move')}
        >
          <CalendarClock aria-hidden />
          Choose another time
        </Button>
        <Button
          type="button"
          variant="ghost"
          aria-expanded={mode === 'cancel'}
          onClick={() => setMode(mode === 'cancel' ? null : 'cancel')}
        >
          <X aria-hidden />
          Cancel booking
        </Button>
      </div>
      {mode && <ChangeBooking {...props} mode={mode} onClose={() => setMode(null)} />}
    </div>
  );
}
