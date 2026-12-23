import { Link, Section, Text } from 'react-email';
import { formatPaisa } from '@/lib/money';
import { formatBookingTime } from '@/lib/booking-text';
import { Action, C, EmailLayout, Line, Panel, Paragraph } from './Layout';

export type BookingEvent = 'booked' | 'reminder' | 'rescheduled' | 'cancelled';

export type BookingEmailProps = {
  event: BookingEvent;
  booking: {
    reference: string;
    contactName: string;
    serviceName: string;
    choice: string | null;
    vehicle: string | null;
    startsAt: Date;
    addons: { name: string; pricePaisa: number | null }[];
  };
  link: string;
  calendarLink: string;
};

const COPY: Record<BookingEvent, { subject: string; title: string; text: string }> = {
  booked: {
    subject: 'Booked:',
    title: 'Your booking is confirmed',
    text: 'Thank you for booking with us. Your time is reserved. Please arrive a few minutes early.',
  },
  reminder: {
    subject: 'See you tomorrow:',
    title: 'See you tomorrow',
    text: 'A reminder of your booking at our workshop.',
  },
  rescheduled: {
    subject: 'New time for',
    title: 'Your booking has a new time',
    text: 'We have moved your booking. The new time is below.',
  },
  cancelled: {
    subject: 'Cancelled:',
    title: 'Your booking is cancelled',
    text: 'Your booking is cancelled and the time is free again. We hope to see you another time.',
  },
};

export const bookingEmailSubject = (
  event: BookingEvent,
  booking: { serviceName: string; reference: string },
) => `${COPY[event].subject} ${booking.serviceName} ${booking.reference}`;

export function BookingEmail({ event, booking, link, calendarLink }: BookingEmailProps) {
  const copy = COPY[event];
  const active = event !== 'cancelled';
  return (
    <EmailLayout preview={`${copy.title}: ${formatBookingTime(booking.startsAt)}`} title={copy.title}>
      <Paragraph>Hi {booking.contactName},</Paragraph>
      <Paragraph>{copy.text}</Paragraph>
      <Panel>
        <Text style={{ margin: 0, fontSize: 13, letterSpacing: 1, color: C.muted }}>
          {booking.serviceName.toUpperCase()}
        </Text>
        <Text style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 700, color: active ? C.neon : C.text }}>
          {formatBookingTime(booking.startsAt)}
        </Text>
        <Section style={{ marginTop: 16 }}>
          <Line label="Booking" value={booking.reference} />
          {booking.choice && <Line label="Service" value={booking.choice} />}
          {booking.vehicle && <Line label="Car" value={booking.vehicle} />}
          {booking.addons.map((addon) => (
            <Line
              key={addon.name}
              label={`+ ${addon.name}`}
              value={addon.pricePaisa === null ? 'Price on request' : formatPaisa(addon.pricePaisa)}
            />
          ))}
        </Section>
      </Panel>
      {active && (
        <>
          <Section style={{ margin: '0 0 16px' }}>
            <Action href={link}>View or change your booking</Action>
          </Section>
          <Paragraph muted>
            <Link href={calendarLink} style={{ color: C.neon }}>
              Add it to your calendar
            </Link>
            . Need to change it? Open your booking, or call or message us.
          </Paragraph>
        </>
      )}
    </EmailLayout>
  );
}

/** A short notice: a new booking or quote request for the shop, or a receipt for the customer. */
export function NoticeEmail({
  title,
  lines,
  text,
  link,
  linkLabel,
}: {
  title: string;
  lines: [string, string][];
  /** Longer text, such as a job description, shown below the details. */
  text?: string;
  link?: string;
  linkLabel?: string;
}) {
  return (
    <EmailLayout preview={title} title={title}>
      <Panel>
        {lines.map(([label, value]) => (
          <Line key={label} label={label} value={value} />
        ))}
      </Panel>
      {text
        ?.split(/\n+/)
        .filter(Boolean)
        .map((line, index) => {
          const link = /^(.+?): (https:\/\/\S+)$/.exec(line);
          return (
            <Paragraph key={index}>
              {link ? (
                <Link href={link[2]} style={{ color: C.neon }}>
                  {link[1]}
                </Link>
              ) : (
                line
              )}
            </Paragraph>
          );
        })}
      {link && (
        <Section style={{ margin: '0 0 16px' }}>
          <Action href={link}>{linkLabel ?? 'Open'}</Action>
        </Section>
      )}
    </EmailLayout>
  );
}
