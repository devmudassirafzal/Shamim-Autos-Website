import 'server-only';
import { BookingEmail, type BookingEvent, bookingEmailSubject, NoticeEmail } from '@/emails/BookingEmail';
import { site } from '@/config/site';
import { formatBookingTime } from '@/lib/booking-text';
import { formatPaisa } from '@/lib/money';
import { bookingLink, HOLDING, staffEmails } from './bookings';
import { emailsAlert } from './staff-alerts';
import { notifyStaff } from './admin/notifications';
import { db } from './db';
import { sendEmail } from './email';
import { signKey } from './signed-keys';

const load = (id: string) =>
  db().booking.findUnique({
    where: { id },
    include: { service: { select: { name: true } }, package: { select: { name: true } } },
  });

type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

export type BookedAddon = { name: string; pricePaisa: number | null };

export const bookingAddons = (value: unknown): BookedAddon[] =>
  Array.isArray(value) ? (value as BookedAddon[]) : [];

/** What was chosen, in one line: "Standard package · Oil: Shell". */
export const bookingChoice = (booking: {
  package: { name: string } | null;
  serviceItem: string | null;
  oilPreference: string | null;
}) =>
  [
    booking.package && `${booking.package.name} package`,
    booking.serviceItem,
    booking.oilPreference && `Oil: ${booking.oilPreference}`,
  ]
    .filter(Boolean)
    .join(' · ') || null;

export const calendarLink = (booking: { id: string; reference: string }) =>
  `${site.url}/bookings/${booking.reference}/calendar?key=${signKey('booking', booking.id)}`;

function emailProps(booking: Loaded) {
  return {
    reference: booking.reference,
    contactName: booking.contactName,
    serviceName: booking.service.name,
    choice: bookingChoice(booking),
    vehicle: booking.vehicle,
    startsAt: booking.startsAt,
    addons: bookingAddons(booking.addons),
  };
}

/** Emails the customer, if they gave an address. Never throws. */
export async function emailBooking(id: string, event: BookingEvent): Promise<boolean> {
  try {
    const booking = await load(id);
    if (!booking?.contactEmail) return false;
    const props = emailProps(booking);
    return await sendEmail({
      to: booking.contactEmail,
      subject: bookingEmailSubject(event, props),
      body: BookingEmail({
        event,
        booking: props,
        link: bookingLink(booking),
        calendarLink: calendarLink(booking),
      }),
    });
  } catch (error) {
    console.error(`Booking email "${event}" failed`, error);
    return false;
  }
}

const STAFF_TITLE: Record<Exclude<BookingEvent, 'reminder'>, string> = {
  booked: 'New booking',
  rescheduled: 'Booking moved',
  cancelled: 'Booking cancelled by the customer',
};

/** Tells the shop. Never throws. */
export async function notifyStaffOfBooking(id: string, event: Exclude<BookingEvent, 'reminder'>) {
  try {
    const [booking, to] = await Promise.all([load(id), staffEmails()]);
    if (!booking) return;
    await notifyStaff({
      type: 'booking',
      title: `${event === 'booked' ? 'New booking' : event === 'rescheduled' ? 'Booking moved' : 'Booking cancelled'} ${booking.reference}`,
      body: `${booking.service.name}, ${formatBookingTime(booking.startsAt)}`,
      href: `/admin/bookings?q=${booking.reference}`,
    });
    if (!to.length || !(await emailsAlert('booking'))) return;
    const lines: [string, string][] = [
      ['Booking', booking.reference],
      ['Service', booking.service.name],
      ['When', formatBookingTime(booking.startsAt)],
      ['Customer', booking.contactName],
      ['Mobile', booking.contactPhone],
    ];
    const choice = bookingChoice(booking);
    if (choice) lines.push(['Choice', choice]);
    if (booking.vehicle) lines.push(['Car', booking.vehicle]);
    for (const addon of bookingAddons(booking.addons))
      lines.push([`+ ${addon.name}`, addon.pricePaisa === null ? '' : formatPaisa(addon.pricePaisa)]);
    const text = [
      booking.products && `Products: ${booking.products}`,
      booking.notes && `Notes: ${booking.notes}`,
    ]
      .filter(Boolean)
      .join('\n');
    await Promise.all(
      to.map((address) =>
        sendEmail({
          to: address,
          subject: `${STAFF_TITLE[event]}: ${booking.service.name}, ${formatBookingTime(booking.startsAt)}`,
          body: NoticeEmail({
            title: STAFF_TITLE[event],
            lines,
            text: text || undefined,
            link: bookingLink(booking),
            linkLabel: 'Open the booking',
          }),
        }),
      ),
    );
  } catch (error) {
    console.error(`Staff booking notice "${event}" failed`, error);
  }
}

/**
 * Emails a reminder about a day ahead. Run every hour by Vercel Cron. Bookings made or moved within a day of
 * their time are marked as reminded when saved: the confirmation is still fresh. Each reminder is claimed
 * before it is sent, so two runs at once never send it twice.
 */
/**
 * How far ahead reminders go out. The job may run only once a day (9 am in Pakistan on Vercel's free plan),
 * so the window reaches past closing time tomorrow: every booking is reminded the day before.
 */
const REMINDER_HOURS = 34;

export async function sendDueReminders(now = new Date()): Promise<{ sent: number; due: number }> {
  const hour = 60 * 60 * 1000;
  const due = await db().booking.findMany({
    where: {
      status: { in: HOLDING.filter((status) => status !== 'IN_PROGRESS') },
      reminderSentAt: null,
      contactEmail: { not: null },
      startsAt: { gt: now, lte: new Date(now.getTime() + REMINDER_HOURS * hour) },
    },
    select: { id: true },
    take: 200,
  });
  let sent = 0;
  for (const booking of due) {
    const { count } = await db().booking.updateMany({
      where: { id: booking.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (count && (await emailBooking(booking.id, 'reminder'))) sent += 1;
  }
  return { sent, due: due.length };
}
