'use server';

import { after } from 'next/server';
import { type ActionResult, invalid, SERVER_PROBLEM, TOO_MANY } from '@/lib/action-result';
import { type BookingInput, bookingSchema, rescheduleSchema } from '@/schemas/services';
import { emailBooking, notifyStaffOfBooking } from '@/server/booking-notify';
import { changeAllowed, HOLDING, nextReference, reminderMark, SlotTaken, withSlot } from '@/server/bookings';
import { db } from '@/server/db';
import { guestCustomer } from '@/server/orders';
import { allowRequest } from '@/server/rate-limit';
import { getStoreInfo, MAINTENANCE_REFUSAL } from '@/server/store-info';
import { getAccount } from '@/server/session';
import { checkKey, signKey } from '@/server/signed-keys';

type Booked = { reference: string; key: string };

const slotGone = (error: SlotTaken) =>
  ({ ok: false, message: error.message, fields: { startsAt: error.message } }) as const;

export async function bookServiceAction(input: BookingInput): Promise<ActionResult<Booked>> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const data = parsed.data;

  try {
    if (!(await allowRequest('booking')) || !(await allowRequest('booking', data.phone))) return TOO_MANY;
    if ((await getStoreInfo()).maintenance) return MAINTENANCE_REFUSAL;
    // Fails here, before anything is saved, when the site has no signing secret.
    signKey('booking', 'check');

    const service = await db().service.findFirst({
      where: { slug: data.service, isActive: true, bookable: true },
      include: {
        packages: { where: { isActive: true } },
        offerings: { where: { isActive: true } },
        addons: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!service) return { ok: false, message: 'That service cannot be booked online. Please call us.' };

    const servicePackage = service.packages.find((item) => item.id === data.packageId);
    if (service.packages.length && data.service === 'oil-change' && !servicePackage)
      return { ok: false, message: 'Please choose a package.', fields: { packageId: 'Choose a package.' } };
    const offering = service.offerings.find((item) => item.id === data.offeringId);
    if (service.offerings.length && data.service === 'decoration' && !offering)
      return {
        ok: false,
        message: 'Please choose a service.',
        fields: { offeringId: 'Choose what we should fit or do.' },
      };
    const addons = service.addons
      .filter((addon) => data.addonIds.includes(addon.id))
      .map(({ name, pricePaisa }) => ({ name, pricePaisa }));

    const account = await getAccount();
    const customerId = account?.customerId ?? (await guestCustomer(data));
    const customer = await db().customer.findUnique({
      where: { id: customerId },
      select: { isBlocked: true },
    });
    if (customer?.isBlocked) return { ok: false, message: 'Please call us to book.' };

    const startsAt = new Date(data.startsAt);
    const booking = await withSlot(service.id, startsAt, undefined, async (tx, endsAt) => {
      // A double tap, or a retry after a lost connection, gives back the booking already made.
      const same = await tx.booking.findFirst({
        where: {
          serviceId: service.id,
          contactPhone: data.phone,
          startsAt,
          status: { in: HOLDING },
          createdAt: { gt: new Date(Date.now() - 15 * 60 * 1000) },
        },
        select: { id: true, reference: true },
      });
      if (same) return { ...same, isNew: false };
      const created = await tx.booking.create({
        data: {
          reference: await nextReference(tx, 'BK'),
          serviceId: service.id,
          packageId: servicePackage?.id ?? null,
          customerId,
          contactName: data.name,
          contactPhone: data.phone,
          contactEmail: data.email || null,
          vehicle: data.vehicle,
          startsAt,
          endsAt,
          // The slot was free and is now held, so the booking is confirmed straight away.
          status: 'CONFIRMED',
          serviceItem: offering?.name ?? null,
          oilPreference: data.service === 'oil-change' ? data.oilPreference || null : null,
          addons: addons.length ? addons : undefined,
          products: data.products || null,
          notes: data.notes || null,
          reminderSentAt: reminderMark(startsAt),
        },
        select: { id: true, reference: true },
      });
      return { ...created, isNew: true };
    });

    if (booking.isNew)
      after(async () => {
        await emailBooking(booking.id, 'booked');
        await notifyStaffOfBooking(booking.id, 'booked');
      });
    return { ok: true, reference: booking.reference, key: signKey('booking', booking.id) };
  } catch (error) {
    if (error instanceof SlotTaken) return slotGone(error);
    console.error('Booking failed', error);
    return SERVER_PROBLEM;
  }
}

/** The booking, if this visitor may change it: through its private link or as the signed-in owner. */
async function ownBooking(reference: string, key: string | undefined) {
  const booking = await db().booking.findUnique({
    where: { reference },
    select: { id: true, serviceId: true, startsAt: true, status: true, customerId: true },
  });
  if (!booking) return null;
  if (key && checkKey('booking', booking.id, key)) return booking;
  const account = await getAccount();
  return account && booking.customerId === account.customerId ? booking : null;
}

const NOT_FOUND = { ok: false, message: 'We could not find that booking.' } as const;
const tooLate = (hours: number) =>
  ({
    ok: false,
    message:
      hours > 0
        ? `Bookings can be changed online until ${hours} hours before they start. Please call or message us.`
        : 'This booking can no longer be changed online. Please call or message us.',
  }) as const;

export async function cancelBookingAction(reference: string, key?: string): Promise<ActionResult> {
  try {
    if (!(await allowRequest('booking-change')) || !(await allowRequest('booking-change', reference)))
      return TOO_MANY;
    const booking = await ownBooking(reference, key);
    if (!booking) return NOT_FOUND;
    const { allowed, cutoffHours } = await changeAllowed(booking);
    if (!allowed) return tooLate(cutoffHours);
    const { count } = await db().booking.updateMany({
      where: { id: booking.id, status: { in: ['REQUESTED', 'CONFIRMED'] } },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
    if (count)
      after(async () => {
        await emailBooking(booking.id, 'cancelled');
        await notifyStaffOfBooking(booking.id, 'cancelled');
      });
    return { ok: true };
  } catch (error) {
    console.error('Cancelling a booking failed', error);
    return SERVER_PROBLEM;
  }
}

export async function rescheduleBookingAction(
  reference: string,
  key: string | undefined,
  input: { startsAt: string },
): Promise<ActionResult> {
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    if (!(await allowRequest('booking-change')) || !(await allowRequest('booking-change', reference)))
      return TOO_MANY;
    const booking = await ownBooking(reference, key);
    if (!booking) return NOT_FOUND;
    const { allowed, cutoffHours } = await changeAllowed(booking);
    if (!allowed) return tooLate(cutoffHours);
    const startsAt = new Date(parsed.data.startsAt);
    if (startsAt.getTime() === booking.startsAt.getTime())
      return {
        ok: false,
        message: 'That is the time you already have.',
        fields: { startsAt: 'Choose a different time.' },
      };

    await withSlot(booking.serviceId, startsAt, booking.id, (tx, endsAt) =>
      tx.booking.update({
        where: { id: booking.id },
        data: { startsAt, endsAt, reminderSentAt: reminderMark(startsAt) },
      }),
    );
    after(async () => {
      await emailBooking(booking.id, 'rescheduled');
      await notifyStaffOfBooking(booking.id, 'rescheduled');
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof SlotTaken) return slotGone(error);
    console.error('Moving a booking failed', error);
    return SERVER_PROBLEM;
  }
}
