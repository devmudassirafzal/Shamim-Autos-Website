import 'server-only';
import type { BookingStatus } from '@/generated/prisma/enums';
import { type HoursRow, minutesOf, nextBookingStatuses, serviceColour, timeOf } from '@/lib/booking-status';
import { formatBookingTime } from '@/lib/booking-text';
import { customerWhatsappLink, fillTemplate } from '@/lib/order-messages';
import { addDays, pakistanDay, slotsForDay, startOfDay, weekdayOf } from '@/lib/slots';
import { bookingLink, HOLDING, nextReference, reminderMark, withSlot } from '../bookings';
import { db } from '../db';
import { guestCustomer } from '../orders';
import { getSetting } from '../settings';
import { logActivity } from './activity';
import type { StaffActor } from './orders';

/** Services that take bookings, in menu order, each with its calendar colour. */
export async function bookableServices() {
  const services = await db().service.findMany({
    where: { bookable: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      slug: true,
      color: true,
      isActive: true,
      durationMinutes: true,
      packages: {
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { sortOrder: 'asc' },
      },
    },
  });
  return services.map((service, index) => ({ ...service, colour: serviceColour(service, index) }));
}

export type CalendarService = Awaited<ReturnType<typeof bookableServices>>[number];

/** Bookings that start between two Pakistan dates (the second one not included). */
export async function calendarBookings(from: string, to: string, serviceId?: string) {
  return db().booking.findMany({
    where: {
      startsAt: { gte: startOfDay(from), lt: startOfDay(to) },
      ...(serviceId ? { serviceId } : {}),
    },
    orderBy: { startsAt: 'asc' },
    select: {
      id: true,
      reference: true,
      contactName: true,
      contactPhone: true,
      vehicle: true,
      status: true,
      startsAt: true,
      endsAt: true,
      walkIn: true,
      serviceId: true,
      package: { select: { name: true } },
      serviceItem: true,
    },
  });
}

export type CalendarBooking = Awaited<ReturnType<typeof calendarBookings>>[number];

export async function getAdminBooking(id: string) {
  const [booking, quote] = await Promise.all([
    db().booking.findUnique({
      where: { id },
      include: {
        service: { select: { id: true, name: true, color: true } },
        package: { select: { name: true } },
        customer: { select: { id: true, tags: true, _count: { select: { bookings: true, orders: true } } } },
      },
    }),
    db().quoteRequest.findUnique({ where: { bookingId: id }, select: { id: true, reference: true } }),
  ]);
  return booking && { ...booking, quote };
}

const MESSAGE_FOR: Partial<
  Record<BookingStatus, 'bookingConfirmed' | 'bookingCancelled' | 'bookingCompleted' | 'bookingNoShow'>
> = {
  CONFIRMED: 'bookingConfirmed',
  CANCELLED: 'bookingCancelled',
  COMPLETED: 'bookingCompleted',
  NO_SHOW: 'bookingNoShow',
};

/** A one-tap WhatsApp message to the customer about the booking's current status, or null when there is none. */
export async function bookingWhatsapp(booking: {
  id: string;
  reference: string;
  status: BookingStatus;
  contactName: string;
  contactPhone: string;
  startsAt: Date;
  service: { name: string };
}) {
  const key = MESSAGE_FOR[booking.status === 'IN_PROGRESS' ? 'CONFIRMED' : booking.status];
  if (!key) return null;
  const templates = await getSetting('whatsapp-templates');
  const text = fillTemplate(templates[key], {
    name: booking.contactName.split(' ')[0] ?? booking.contactName,
    service: booking.service.name.toLowerCase(),
    reference: booking.reference,
    time: formatBookingTime(booking.startsAt),
    link: bookingLink(booking),
  });
  return customerWhatsappLink(booking.contactPhone, text);
}

/** Moves a booking on. The check and the change are one statement, so two staff cannot both move it. */
export async function changeBookingStatus(id: string, to: BookingStatus, actor: StaffActor) {
  const booking = await db().booking.findUnique({
    where: { id },
    select: { status: true, reference: true },
  });
  if (!booking) return { ok: false as const, message: 'That booking was not found.' };
  if (!nextBookingStatuses(booking.status).includes(to))
    return { ok: false as const, message: 'The booking changed in the meantime. Reload the page.' };
  return db().$transaction(async (tx) => {
    const { count } = await tx.booking.updateMany({
      where: { id, status: booking.status },
      data: { status: to, ...(to === 'CANCELLED' ? { cancelledAt: new Date() } : {}) },
    });
    if (!count)
      return { ok: false as const, message: 'The booking changed in the meantime. Reload the page.' };
    await logActivity(
      {
        userId: actor.userId,
        action: 'status',
        entity: 'booking',
        entityId: id,
        before: { status: booking.status },
        after: { status: to },
        details: { name: booking.reference },
      },
      tx,
    );
    return { ok: true as const };
  });
}

export async function saveStaffNote(id: string, note: string, actor: StaffActor) {
  const booking = await db().booking.findUnique({
    where: { id },
    select: { staffNote: true, reference: true },
  });
  if (!booking) return false;
  await db().$transaction(async (tx) => {
    await tx.booking.update({ where: { id }, data: { staffNote: note || null } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'booking',
        entityId: id,
        before: { staffNote: booking.staffNote },
        after: { staffNote: note || null },
        details: { name: booking.reference },
      },
      tx,
    );
  });
  return true;
}

/** Free times for a service on one day, as staff see them: notice does not apply, the slot rules do. */
export async function staffSlots(serviceId: string, day: string) {
  const start = startOfDay(day);
  const end = startOfDay(addDays(day, 1));
  const [rules, blocked, taken] = await Promise.all([
    db().slotRule.findMany({ where: { isActive: true } }),
    db().blockedDate.findFirst({ where: { date: new Date(`${day}T00:00:00Z`) } }),
    db().booking.findMany({
      where: { status: { in: HOLDING }, startsAt: { lt: end }, endsAt: { gt: start } },
      select: { serviceId: true, startsAt: true, endsAt: true },
    }),
  ]);
  const slots = slotsForDay(day, {
    serviceId,
    rules,
    blocked: new Set(),
    taken,
    now: new Date(),
    minNoticeMinutes: 0,
  });
  return {
    blocked: blocked ? (blocked.reason ?? 'Closed') : null,
    slots: slots.map(({ startsAt, time, left, capacity }) => ({
      startsAt: startsAt.toISOString(),
      time,
      left,
      capacity,
    })),
  };
}

export type WalkIn = {
  serviceId: string;
  packageId: string | null;
  startsAt: Date;
  /** Fit it in even when the slot is full or outside the opening hours. */
  squeeze: boolean;
  name: string;
  phone: string;
  email: string;
  vehicle: string;
  notes: string;
  staffNote: string;
};

/** The customer with this mobile number, with or without an account, or a new one. */
async function customerFor(data: { name: string; phone: string; email: string }) {
  const known = await db().customer.findFirst({
    where: { phone: data.phone },
    orderBy: { userId: { sort: 'desc', nulls: 'last' } },
    select: { id: true },
  });
  return known?.id ?? guestCustomer(data);
}

/** Books a customer at the counter or on the phone. Slots are still checked under the lock unless squeezed in. */
export async function createWalkIn(data: WalkIn, actor: StaffActor) {
  const service = await db().service.findFirst({
    where: { id: data.serviceId, bookable: true },
    select: { id: true, name: true, durationMinutes: true, packages: { select: { id: true } } },
  });
  if (!service) return { ok: false as const, message: 'Choose a service.' };
  const packageId = service.packages.some(({ id }) => id === data.packageId) ? data.packageId : null;
  const customerId = await customerFor(data);

  const save = async (tx: Parameters<Parameters<typeof withSlot>[3]>[0], endsAt: Date) => {
    const created = await tx.booking.create({
      data: {
        reference: await nextReference(tx, 'BK'),
        serviceId: service.id,
        packageId,
        customerId,
        contactName: data.name,
        contactPhone: data.phone,
        contactEmail: data.email || null,
        vehicle: data.vehicle || null,
        startsAt: data.startsAt,
        endsAt,
        status: 'CONFIRMED',
        notes: data.notes || null,
        staffNote: data.staffNote || null,
        walkIn: true,
        reminderSentAt: reminderMark(data.startsAt),
      },
      select: { id: true, reference: true },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'create',
        entity: 'booking',
        entityId: created.id,
        details: { name: created.reference, service: service.name, walkIn: true, squeezed: data.squeeze },
      },
      tx,
    );
    return created;
  };

  if (data.squeeze)
    return {
      ok: true as const,
      booking: await db().$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('bookings'))`;
        return save(tx, new Date(data.startsAt.getTime() + service.durationMinutes * 60_000));
      }),
    };
  return { ok: true as const, booking: await withSlot(service.id, data.startsAt, undefined, save) };
}

/* ---------- Opening hours and closed days ---------- */

/** The weekly hours for one scope: every service (null) or one service's own hours. */
export async function hoursFor(serviceId: string | null): Promise<HoursRow[]> {
  const rules = await db().slotRule.findMany({
    where: { serviceId, isActive: true },
    orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
  });
  return rules.map((rule) => ({
    weekday: rule.weekday,
    start: timeOf(rule.startMinute),
    end: timeOf(rule.endMinute),
    slotMinutes: rule.slotMinutes,
    capacity: rule.capacity,
  }));
}

/** Replaces a scope's weekly hours. Bookings already made keep their times. */
export async function saveHours(serviceId: string | null, rows: HoursRow[], actor: StaffActor) {
  const before = await hoursFor(serviceId);
  await db().$transaction(async (tx) => {
    await tx.slotRule.deleteMany({ where: { serviceId } });
    if (rows.length)
      await tx.slotRule.createMany({
        data: rows.map((row) => ({
          serviceId,
          weekday: row.weekday,
          startMinute: minutesOf(row.start)!,
          endMinute: minutesOf(row.end)!,
          slotMinutes: row.slotMinutes,
          capacity: row.capacity,
        })),
      });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'opening-hours',
        entityId: serviceId,
        before: { hours: before },
        after: { hours: rows },
      },
      tx,
    );
  });
}

export async function blockedDates() {
  return db().blockedDate.findMany({
    where: { date: { gte: new Date(`${pakistanDay(new Date())}T00:00:00Z`) } },
    orderBy: { date: 'asc' },
  });
}

/** Closes the shop for bookings on a day. Bookings already on that day are counted so staff can call them. */
export async function blockDate(day: string, reason: string, actor: StaffActor) {
  const date = new Date(`${day}T00:00:00Z`);
  const affected = await db().booking.count({
    where: { status: { in: HOLDING }, startsAt: { gte: startOfDay(day), lt: startOfDay(addDays(day, 1)) } },
  });
  await db().$transaction(async (tx) => {
    const saved = await tx.blockedDate.upsert({
      where: { date },
      create: { date, reason: reason || null },
      update: { reason: reason || null },
    });
    await logActivity(
      {
        userId: actor.userId,
        action: 'create',
        entity: 'closed-day',
        entityId: saved.id,
        details: { day, reason },
      },
      tx,
    );
  });
  return affected;
}

export async function unblockDate(id: string, actor: StaffActor) {
  await db().$transaction(async (tx) => {
    const removed = await tx.blockedDate.delete({ where: { id } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'delete',
        entity: 'closed-day',
        entityId: id,
        details: { day: removed.date.toISOString().slice(0, 10) },
      },
      tx,
    );
  });
}

export async function saveServiceColour(serviceId: string, colour: string, actor: StaffActor) {
  const service = await db().service.findUnique({
    where: { id: serviceId },
    select: { color: true, name: true },
  });
  if (!service) return;
  await db().$transaction(async (tx) => {
    await tx.service.update({ where: { id: serviceId }, data: { color: colour } });
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'service',
        entityId: serviceId,
        before: { color: service.color },
        after: { color: colour },
        details: { name: service.name },
      },
      tx,
    );
  });
}

/* ---------- Calendar ranges ---------- */

export type CalendarView = 'day' | 'week' | 'month';

/** The first and last-plus-one day a view shows around `day`. Weeks start on Monday, as in Pakistan. */
export function viewRange(view: CalendarView, day: string): { from: string; to: string } {
  if (view === 'day') return { from: day, to: addDays(day, 1) };
  const monday = (value: string) => addDays(value, -((weekdayOf(value) + 6) % 7));
  if (view === 'week') {
    const from = monday(day);
    return { from, to: addDays(from, 7) };
  }
  const first = `${day.slice(0, 7)}-01`;
  const from = monday(first);
  const nextMonth = new Date(`${first}T00:00:00Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const last = addDays(nextMonth.toISOString().slice(0, 10), -1);
  return { from, to: addDays(monday(last), 7) };
}

/** Where the previous and next buttons go. */
export function stepDay(view: CalendarView, day: string, direction: 1 | -1): string {
  if (view === 'day') return addDays(day, direction);
  if (view === 'week') return addDays(day, 7 * direction);
  const date = new Date(`${day.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + direction);
  return date.toISOString().slice(0, 10);
}
