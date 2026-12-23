import type { BookingStatus } from '@/generated/prisma/enums';

const inPakistan = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', ...options });

const longDate = inPakistan({ weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = inPakistan({ weekday: 'short', day: 'numeric', month: 'short' });
const clock = inPakistan({ hour: 'numeric', minute: '2-digit', hour12: true });

/** "10:30 am". */
export const formatClock = (value: Date) =>
  clock.format(value).replace(/\s?(am|pm)$/i, (_, half) => ` ${half}`);

/** "Monday 28 December at 10:30 am", Pakistan time. */
export const formatBookingTime = (value: Date) => `${longDate.format(value)} at ${formatClock(value)}`;

/** "Mon 28 Dec", for the date picker. */
export const formatShortDay = (value: Date) => shortDay.format(value);

export const BOOKING_STATUS: Record<BookingStatus, string> = {
  REQUESTED: 'Waiting for us to confirm',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Done',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'Missed',
};

export const QUOTE_SERVICE_NAME = { turning: 'Turning work', decoration: 'Decoration' } as const;
