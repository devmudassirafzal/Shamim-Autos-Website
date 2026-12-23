import 'server-only';
import { site } from '@/config/site';
import type { BookingStatus } from '@/generated/prisma/enums';
import {
  addDays,
  canChangeBooking,
  findSlot,
  pakistanDay,
  type SlotQuery,
  slotsForDays,
  startOfDay,
} from '@/lib/slots';
import { db } from './db';
import type { Tx } from './orders';
import { getSetting } from './settings';
import { checkKey, signKey } from './signed-keys';

/** Bookings that still hold their place in a slot. */
export const HOLDING: BookingStatus[] = ['REQUESTED', 'CONFIRMED', 'IN_PROGRESS'];

/** BK-2026-000045 or QT-2026-000012. The counter row is locked by the update, so two requests never share one. */
export async function nextReference(tx: Tx, kind: 'BK' | 'QT', now = new Date()): Promise<string> {
  const year = Number(pakistanDay(now).slice(0, 4));
  const { last } = await tx.referenceCounter.upsert({
    where: { kind_year: { kind, year } },
    create: { kind, year, last: 1 },
    update: { last: { increment: 1 } },
    select: { last: true },
  });
  return `${kind}-${year}-${String(last).padStart(6, '0')}`;
}

/** The customer's private link to their booking. */
export const bookingLink = (booking: { id: string; reference: string }) =>
  `${site.url}/bookings/${booking.reference}?key=${signKey('booking', booking.id)}`;

/** Everything the slot rules need for a service between two Pakistan dates. */
async function slotQuery(
  client: Tx,
  serviceId: string,
  from: string,
  days: number,
  ignoreBookingId?: string,
) {
  const start = startOfDay(from);
  const end = startOfDay(addDays(from, days));
  const [settings, rules, blocked, taken] = await Promise.all([
    getSetting('bookings'),
    client.slotRule.findMany({ where: { isActive: true } }),
    client.blockedDate.findMany({
      where: { date: { gte: new Date(`${from}T00:00:00Z`) } },
      select: { date: true },
    }),
    client.booking.findMany({
      where: {
        status: { in: HOLDING },
        startsAt: { lt: end },
        endsAt: { gt: start },
        ...(ignoreBookingId ? { id: { not: ignoreBookingId } } : {}),
      },
      select: { serviceId: true, startsAt: true, endsAt: true },
    }),
  ]);
  const query: SlotQuery = {
    serviceId,
    rules,
    blocked: new Set(blocked.map(({ date }) => date.toISOString().slice(0, 10))),
    taken,
    now: new Date(),
    minNoticeMinutes: settings.minNoticeMinutes,
  };
  return { query, settings };
}

export type DaySlots = {
  day: string;
  slots: { startsAt: string; time: string; left: number; capacity: number }[];
};

/** Free slots for the booking window, ready to send to the browser. */
export async function availableDays(serviceId: string, ignoreBookingId?: string): Promise<DaySlots[]> {
  const { daysAhead } = await getSetting('bookings');
  const today = pakistanDay(new Date());
  const { query } = await slotQuery(db(), serviceId, today, daysAhead, ignoreBookingId);
  return slotsForDays(today, daysAhead, query).map(({ day, slots }) => ({
    day,
    slots: slots.map(({ startsAt, time, left, capacity }) => ({
      startsAt: startsAt.toISOString(),
      time,
      left,
      capacity,
    })),
  }));
}

export class SlotTaken extends Error {
  constructor() {
    super('Someone just booked that time. Please choose another.');
  }
}

/**
 * Checks the slot and saves inside one transaction that holds a lock, so two people can never take the last place
 * in a slot at the same time. Returns the slot's end.
 */
export async function withSlot<T>(
  serviceId: string,
  startsAt: Date,
  ignoreBookingId: string | undefined,
  save: (tx: Tx, endsAt: Date) => Promise<T>,
): Promise<T> {
  return db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('bookings'))`;
    const day = pakistanDay(startsAt);
    const { query, settings } = await slotQuery(tx, serviceId, day, 1, ignoreBookingId);
    const lastDay = addDays(pakistanDay(new Date()), settings.daysAhead - 1);
    const slot = day <= lastDay ? findSlot(startsAt, query) : undefined;
    if (!slot) throw new SlotTaken();
    return save(tx, slot.endsAt);
  });
}

/** Whether the customer may still cancel or move it, under the shop's cut-off. */
export async function changeAllowed(booking: { startsAt: Date; status: BookingStatus }) {
  const { changeCutoffHours } = await getSetting('bookings');
  return {
    allowed: canChangeBooking(booking, new Date(), changeCutoffHours),
    cutoffHours: changeCutoffHours,
  };
}

/** Where staff notices go: the address in settings, or every active owner account. */
export async function staffEmails(): Promise<string[]> {
  const { staffEmail } = await getSetting('bookings');
  if (staffEmail) return [staffEmail];
  const owners = await db().user.findMany({
    where: { role: 'OWNER', isActive: true, email: { not: null } },
    select: { email: true },
  });
  return owners.map(({ email }) => email!);
}

/** Set as `reminderSentAt` when a booking is made or moved: null when a reminder should still go out. */
export const reminderMark = (startsAt: Date, now = new Date()) =>
  startsAt.getTime() - now.getTime() < 24 * 60 * 60 * 1000 ? now : null;

/** A booking for its own page: through its private link, or for the signed-in customer who made it. */
export async function getOwnBooking(reference: string, key: string | undefined, customerId: string | null) {
  const booking = await db().booking.findUnique({
    where: { reference },
    include: {
      service: { select: { name: true, slug: true } },
      package: { select: { name: true } },
    },
  });
  if (!booking) return null;
  const byKey = Boolean(key) && checkKey('booking', booking.id, key);
  const byAccount = customerId !== null && booking.customerId === customerId;
  return byKey || byAccount ? booking : null;
}
