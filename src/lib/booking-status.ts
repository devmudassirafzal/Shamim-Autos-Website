import type { BookingStatus } from '@/generated/prisma/enums';

/** What staff can move a booking to from each status. Finished bookings stay as they are. */
const NEXT: Record<BookingStatus, BookingStatus[]> = {
  REQUESTED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'COMPLETED', 'NO_SHOW', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export const nextBookingStatuses = (status: BookingStatus) => NEXT[status];

/** Staff labels. The brief's names: New, Confirmed, In progress, Completed, Cancelled, No-show. */
export const STAFF_BOOKING_STATUS: Record<BookingStatus, string> = {
  REQUESTED: 'New',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'No-show',
};

export const BOOKING_STATUSES = [
  'REQUESTED',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
] as const satisfies readonly BookingStatus[];

/** Colours for services without their own. Each is readable as a thin bar on the dark admin surfaces. */
export const SERVICE_COLOURS = ['#90F20D', '#38BDF8', '#F59E0B', '#C084FC', '#F472B6', '#2DD4BF'];

export const serviceColour = (service: { color: string | null }, index: number) =>
  service.color ?? SERVICE_COLOURS[index % SERVICE_COLOURS.length]!;

/** "10:30" → 630. Null for anything that is not a time of day. */
export function minutesOf(time: string): number | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** 630 → "10:30". */
export const timeOf = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export type HoursRow = { weekday: number; start: string; end: string; slotMinutes: number; capacity: number };

/** Problems with a week of opening hours, by row index. Empty when it can be saved. */
export function hoursProblems(rows: HoursRow[]): Record<number, string> {
  const problems: Record<number, string> = {};
  rows.forEach((row, index) => {
    const start = minutesOf(row.start);
    const end = minutesOf(row.end);
    if (start === null || end === null) problems[index] = 'Enter times like 10:00.';
    else if (end <= start) problems[index] = 'Closing must be after opening.';
    else if (row.slotMinutes > end - start) problems[index] = 'The slot is longer than the opening time.';
    else {
      const clash = rows.findIndex((other, at) => {
        if (at === index || other.weekday !== row.weekday) return false;
        const otherStart = minutesOf(other.start);
        const otherEnd = minutesOf(other.end);
        return otherStart !== null && otherEnd !== null && otherStart < end && otherEnd > start;
      });
      if (clash !== -1) problems[index] = 'These hours overlap another row on the same day.';
    }
  });
  return problems;
}
