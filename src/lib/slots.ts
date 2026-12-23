// Booking slots, worked out from the weekly opening rules. Pure functions, so they can be tested without a database.
// All dates are Pakistan dates ("2026-12-24"). Pakistan has no daylight saving, so the offset is always five hours.

const OFFSET_MS = 5 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** A Pakistan calendar date, "YYYY-MM-DD". */
export type Day = string;

export type SlotRule = {
  /** Null covers every service that has no rules of its own on that weekday. */
  serviceId: string | null;
  /** 0 is Sunday. */
  weekday: number;
  /** Minutes after midnight, Pakistan time. */
  startMinute: number;
  endMinute: number;
  slotMinutes: number;
  capacity: number;
};

/** A booking that holds its place: requested, confirmed or in progress. */
export type TakenSlot = { serviceId: string; startsAt: Date; endsAt: Date };

export type Slot = { startsAt: Date; endsAt: Date; time: string; left: number; capacity: number };

export type SlotQuery = {
  serviceId: string;
  rules: SlotRule[];
  blocked: ReadonlySet<Day>;
  taken: TakenSlot[];
  now: Date;
  /** The earliest slot starts at least this long after `now`. */
  minNoticeMinutes: number;
};

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** The Pakistan date of a moment. */
export const pakistanDay = (moment: Date): Day =>
  new Date(moment.getTime() + OFFSET_MS).toISOString().slice(0, 10);

/** Midnight at the start of a Pakistan date, as a real moment. */
export const startOfDay = (day: Day): Date => new Date(Date.parse(`${day}T00:00:00Z`) - OFFSET_MS);

export const addDays = (day: Day, days: number): Day =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export const weekdayOf = (day: Day) => new Date(`${day}T00:00:00Z`).getUTCDay();

/** "14:30", Pakistan time. */
export const pakistanTime = (moment: Date) =>
  new Date(moment.getTime() + OFFSET_MS).toISOString().slice(11, 16);

/** A service's own rules for the weekday win; without them the general rules apply. */
export function rulesFor(rules: SlotRule[], serviceId: string, weekday: number): SlotRule[] {
  const own = rules.filter((rule) => rule.weekday === weekday && rule.serviceId === serviceId);
  return own.length ? own : rules.filter((rule) => rule.weekday === weekday && rule.serviceId === null);
}

/** Bookings that use the same rules, and so the same places, as `serviceId` on that weekday. */
function sharesPlaces(rules: SlotRule[], weekday: number, rule: SlotRule, otherServiceId: string) {
  if (rule.serviceId !== null) return otherServiceId === rule.serviceId;
  return !rules.some((item) => item.weekday === weekday && item.serviceId === otherServiceId);
}

/** Every slot of the day that still has a place, in time order. */
export function slotsForDay(day: Day, query: SlotQuery): Slot[] {
  if (query.blocked.has(day)) return [];
  const weekday = weekdayOf(day);
  const midnight = startOfDay(day).getTime();
  const earliest = query.now.getTime() + query.minNoticeMinutes * MINUTE;
  const slots: Slot[] = [];

  for (const rule of rulesFor(query.rules, query.serviceId, weekday)) {
    if (rule.slotMinutes <= 0) continue;
    const taken = query.taken.filter((item) => sharesPlaces(query.rules, weekday, rule, item.serviceId));
    for (
      let minute = rule.startMinute;
      minute + rule.slotMinutes <= rule.endMinute;
      minute += rule.slotMinutes
    ) {
      const startsAt = new Date(midnight + minute * MINUTE);
      const endsAt = new Date(startsAt.getTime() + rule.slotMinutes * MINUTE);
      if (startsAt.getTime() < earliest) continue;
      const used = taken.filter((item) => item.startsAt < endsAt && item.endsAt > startsAt).length;
      const left = rule.capacity - used;
      if (left > 0)
        slots.push({ startsAt, endsAt, time: pakistanTime(startsAt), left, capacity: rule.capacity });
    }
  }
  return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

/** The bookable days from `from`, each with its free slots. Days without a free slot are included, empty. */
export function slotsForDays(from: Day, days: number, query: SlotQuery): { day: Day; slots: Slot[] }[] {
  return Array.from({ length: days }, (_, index) => {
    const day = addDays(from, index);
    return { day, slots: slotsForDay(day, query) };
  });
}

/** The slot that starts at `startsAt`, if it is still free. */
export const findSlot = (startsAt: Date, query: SlotQuery): Slot | undefined =>
  slotsForDay(pakistanDay(startsAt), query).find((slot) => slot.startsAt.getTime() === startsAt.getTime());

/** Customers may cancel or move a booking until `cutoffHours` before it starts. */
export const canChangeBooking = (
  booking: { startsAt: Date; status: string },
  now: Date,
  cutoffHours: number,
): boolean =>
  ['REQUESTED', 'CONFIRMED'].includes(booking.status) &&
  booking.startsAt.getTime() - now.getTime() >= cutoffHours * 60 * MINUTE;
