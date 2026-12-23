// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, pakistanDay, startOfDay } from '@/lib/slots';
import { sendDueReminders } from '@/server/booking-notify';
import { availableDays, nextReference, SlotTaken, withSlot } from '@/server/bookings';
import { db } from '@/server/db';

// Runs against the database in DATABASE_URL, on a service it creates and removes itself.
const mark = `test-${randomUUID().slice(0, 8)}`;

describe.skipIf(!process.env.DATABASE_URL)('bookings in the database', () => {
  let serviceId: string;
  // 10:00 in Pakistan, three days from now: past any notice time and inside the booking window.
  const day = addDays(pakistanDay(new Date()), 3);
  const tenAm = new Date(startOfDay(day).getTime() + 10 * 60 * 60 * 1000);

  beforeAll(async () => {
    const service = await db().service.create({
      data: {
        slug: mark,
        name: `${mark} service`,
        durationMinutes: 60,
        // One place an hour, 10:00 to 12:00, every day.
        slotRules: {
          create: Array.from({ length: 7 }, (_, weekday) => ({
            weekday,
            startMinute: 600,
            endMinute: 720,
            slotMinutes: 60,
            capacity: 1,
          })),
        },
      },
    });
    serviceId = service.id;
  });

  const book = (startsAt: Date, ignore?: string) =>
    withSlot(serviceId, startsAt, ignore, async (tx, endsAt) =>
      tx.booking.create({
        data: {
          reference: await nextReference(tx, 'BK'),
          serviceId,
          contactName: `${mark} customer`,
          contactPhone: '03000000000',
          startsAt,
          endsAt,
          status: 'CONFIRMED',
        },
      }),
    );

  it('gives the last place to only one of two people booking at the same moment', async () => {
    const results = await Promise.allSettled([book(tenAm), book(tenAm)]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const failed = results.find((result) => result.status === 'rejected');
    expect(failed?.status === 'rejected' && failed.reason).toBeInstanceOf(SlotTaken);

    const days = await availableDays(serviceId);
    const times = days.find((item) => item.day === day)?.slots.map((slot) => slot.startsAt);
    expect(times).toEqual([new Date(tenAm.getTime() + 60 * 60 * 1000).toISOString()]);
  });

  it('refuses a time that is not a slot, and lets a booking keep its own place when moved', async () => {
    await expect(book(new Date(tenAm.getTime() + 15 * 60 * 1000))).rejects.toBeInstanceOf(SlotTaken);
    const mine = await db().booking.findFirstOrThrow({ where: { serviceId, startsAt: tenAm } });
    await expect(book(tenAm, mine.id)).resolves.toBeTruthy();
    expect((await availableDays(serviceId, mine.id)).find((item) => item.day === day)?.slots).toHaveLength(1);
  });

  it('numbers bookings in order', async () => {
    const [first, second] = await db().$transaction(async (tx) => [
      await nextReference(tx, 'QT'),
      await nextReference(tx, 'QT'),
    ]);
    expect(first).toMatch(/^QT-\d{4}-\d{6}$/);
    expect(Number(second!.slice(-6))).toBe(Number(first!.slice(-6)) + 1);
  });

  it('sends each reminder once, about a day ahead', async () => {
    const soon = new Date(Date.now() + 20 * 60 * 60 * 1000);
    const booking = await db().booking.create({
      data: {
        reference: `${mark}-reminder`,
        serviceId,
        contactName: `${mark} customer`,
        contactPhone: '03000000000',
        contactEmail: 'reminder@example.com',
        startsAt: soon,
        endsAt: new Date(soon.getTime() + 60 * 60 * 1000),
        status: 'CONFIRMED',
      },
    });
    const later = await db().booking.create({
      data: {
        reference: `${mark}-later`,
        serviceId,
        contactName: `${mark} customer`,
        contactPhone: '03000000000',
        contactEmail: 'reminder@example.com',
        startsAt: new Date(Date.now() + 40 * 60 * 60 * 1000),
        endsAt: new Date(Date.now() + 41 * 60 * 60 * 1000),
        status: 'CONFIRMED',
      },
    });

    await sendDueReminders();
    const sentAt = (await db().booking.findUniqueOrThrow({ where: { id: booking.id } })).reminderSentAt;
    expect(sentAt).toBeInstanceOf(Date);
    expect((await db().booking.findUniqueOrThrow({ where: { id: later.id } })).reminderSentAt).toBeNull();

    // A second run, or two at once, leaves it alone.
    await Promise.all([sendDueReminders(), sendDueReminders()]);
    expect((await db().booking.findUniqueOrThrow({ where: { id: booking.id } })).reminderSentAt).toEqual(
      sentAt,
    );
  });

  afterAll(async () => {
    await db().booking.deleteMany({ where: { serviceId } });
    await db().service.delete({ where: { id: serviceId } });
  });
});
