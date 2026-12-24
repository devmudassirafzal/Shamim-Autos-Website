'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { type ActionResult, fieldProblem, invalid } from '@/lib/action-result';
import { BOOKING_STATUSES, hoursProblems } from '@/lib/booking-status';
import { fromPakistanInput } from '@/lib/admin-format';
import { DAY_PATTERN } from '@/lib/slots';
import {
  bookingRulesSchema,
  type BookingRulesInput,
  walkInSchema,
  type WalkInInput,
} from '@/schemas/admin-bookings';
import {
  blockDate,
  bookingWhatsapp,
  changeBookingStatus,
  createWalkIn,
  getAdminBooking,
  saveHours,
  saveServiceColour,
  saveStaffNote,
  staffSlots,
  unblockDate,
} from '@/server/admin/bookings';
import { logActivity } from '@/server/admin/activity';
import { withAdmin } from '@/server/admin/session';
import { emailBooking } from '@/server/booking-notify';
import { SlotTaken } from '@/server/bookings';
import { db } from '@/server/db';
import { getSetting, saveSetting } from '@/server/settings';

const id = z.string().min(1).max(40);
const refresh = () => revalidatePath('/admin', 'layout');

export async function bookingStatusAction(
  bookingId: string,
  to: string,
): Promise<ActionResult<{ whatsapp: string | null }>> {
  return withAdmin('bookings', async (admin) => {
    const parsed = z.object({ bookingId: id, to: z.enum(BOOKING_STATUSES) }).safeParse({ bookingId, to });
    if (!parsed.success) return { ok: false, message: 'That change is not possible.' };
    const result = await changeBookingStatus(bookingId, parsed.data.to, admin);
    if (!result.ok) return result;
    const booking = await getAdminBooking(bookingId);
    if (parsed.data.to === 'CONFIRMED') after(() => emailBooking(bookingId, 'booked'));
    if (parsed.data.to === 'CANCELLED') after(() => emailBooking(bookingId, 'cancelled'));
    refresh();
    return { ok: true, whatsapp: booking ? await bookingWhatsapp(booking) : null };
  });
}

export async function bookingNoteAction(bookingId: string, note: string): Promise<ActionResult> {
  return withAdmin('bookings', async (admin) => {
    const parsed = z.string().trim().max(2000, 'Keep the note under 2,000 characters.').safeParse(note);
    if (!parsed.success) return fieldProblem('staffNote', parsed.error.issues[0]!.message);
    if (!id.safeParse(bookingId).success || !(await saveStaffNote(bookingId, parsed.data, admin)))
      return { ok: false, message: 'That booking was not found.' };
    refresh();
    return { ok: true };
  });
}

export type StaffSlots = Awaited<ReturnType<typeof staffSlots>>;

export async function staffSlotsAction(serviceId: string, day: string): Promise<ActionResult<StaffSlots>> {
  return withAdmin('bookings', async () => {
    if (!id.safeParse(serviceId).success || !DAY_PATTERN.test(day))
      return { ok: false, message: 'Choose a service and a day.' };
    return { ok: true, ...(await staffSlots(serviceId, day)) };
  });
}

export async function walkInAction(
  input: WalkInInput,
): Promise<ActionResult<{ id: string; reference: string; whatsapp: string | null }>> {
  return withAdmin('bookings', async (admin) => {
    const parsed = walkInSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const data = parsed.data;
    const startsAt = data.squeeze ? fromPakistanInput(data.at)! : new Date(data.slot);
    try {
      const result = await createWalkIn(
        {
          ...data,
          email: data.email ?? '',
          packageId: data.packageId || null,
          startsAt,
        },
        admin,
      );
      if (!result.ok) return fieldProblem('serviceId', result.message);
      const booking = await getAdminBooking(result.booking.id);
      if (booking?.contactEmail) after(() => emailBooking(result.booking.id, 'booked'));
      refresh();
      return {
        ok: true,
        id: result.booking.id,
        reference: result.booking.reference,
        whatsapp: booking ? await bookingWhatsapp(booking) : null,
      };
    } catch (error) {
      if (error instanceof SlotTaken)
        return fieldProblem(
          'slot',
          'That time was just taken, or is outside the opening hours. Pick another.',
        );
      throw error;
    }
  });
}

const hoursSchema = z.object({
  serviceId: z.string().max(40).nullable(),
  rows: z
    .array(
      z.object({
        weekday: z.int().min(0).max(6),
        start: z.string().max(5),
        end: z.string().max(5),
        slotMinutes: z.int('Whole minutes only.').min(10, 'At least 10 minutes.').max(720),
        capacity: z.int('Whole numbers only.').min(1, 'At least 1.').max(50, 'At most 50.'),
      }),
    )
    .max(60),
});

export async function saveHoursAction(
  input: z.input<typeof hoursSchema>,
): Promise<ActionResult<{ problems?: Record<number, string> }>> {
  return withAdmin('bookings', async (admin) => {
    const parsed = hoursSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const problems = hoursProblems(parsed.data.rows);
    if (Object.keys(problems).length)
      return { ok: false, message: 'Some rows need fixing.', fields: { rows: 'Some rows need fixing.' } };
    if (parsed.data.serviceId) {
      const service = await db().service.findUnique({
        where: { id: parsed.data.serviceId },
        select: { id: true },
      });
      if (!service) return { ok: false, message: 'That service was not found.' };
    }
    await saveHours(parsed.data.serviceId, parsed.data.rows, admin);
    refresh();
    revalidatePath('/services', 'layout');
    return { ok: true };
  });
}

const blockSchema = z.object({
  day: z.string().regex(DAY_PATTERN, 'Choose a date.'),
  reason: z.string().trim().max(120, 'Keep this under 120 characters.').default(''),
});

export async function blockDateAction(
  input: z.input<typeof blockSchema>,
): Promise<ActionResult<{ affected: number }>> {
  return withAdmin('bookings', async (admin) => {
    const parsed = blockSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const affected = await blockDate(parsed.data.day, parsed.data.reason, admin);
    refresh();
    return { ok: true, affected };
  });
}

export async function unblockDateAction(blockedId: string): Promise<ActionResult> {
  return withAdmin('bookings', async (admin) => {
    if (!id.safeParse(blockedId).success) return { ok: false, message: 'That day was not found.' };
    await unblockDate(blockedId, admin);
    refresh();
    return { ok: true };
  });
}

export async function bookingRulesAction(input: BookingRulesInput): Promise<ActionResult> {
  return withAdmin('bookings', async (admin) => {
    const parsed = bookingRulesSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const before = await getSetting('bookings');
    await db().$transaction(async (tx) => {
      const after = await saveSetting(
        'bookings',
        { ...parsed.data, staffEmail: parsed.data.staffEmail || null },
        tx,
      );
      await logActivity(
        { userId: admin.userId, action: 'update', entity: 'settings', entityId: 'bookings', before, after },
        tx,
      );
    });
    refresh();
    return { ok: true };
  });
}

export async function serviceColourAction(serviceId: string, colour: string): Promise<ActionResult> {
  return withAdmin('bookings', async (admin) => {
    if (!id.safeParse(serviceId).success || !/^#[0-9a-f]{6}$/i.test(colour))
      return { ok: false, message: 'Choose a colour.' };
    await saveServiceColour(serviceId, colour.toUpperCase(), admin);
    refresh();
    return { ok: true };
  });
}
