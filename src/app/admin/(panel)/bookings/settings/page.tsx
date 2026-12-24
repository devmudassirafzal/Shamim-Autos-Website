import type { Metadata } from 'next';
import {
  BookingRulesForm,
  ClosedDays,
  HoursEditor,
  ServiceColours,
} from '@/components/admin/bookings/BookingSettings';
import { PageHeader, Panel } from '@/components/admin/ui';
import { pakistanDay } from '@/lib/slots';
import { bookableServices, blockedDates, hoursFor } from '@/server/admin/bookings';
import { requireAdmin } from '@/server/admin/session';
import { getSetting } from '@/server/settings';

export const metadata: Metadata = { title: 'Booking hours' };

const dayLabel = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export default async function BookingSettingsPage() {
  await requireAdmin('bookings', '/admin/bookings/settings');
  const [services, closed, rules, general] = await Promise.all([
    bookableServices(),
    blockedDates(),
    getSetting('bookings'),
    hoursFor(null),
  ]);
  const own = await Promise.all(
    services.map(async (service) => [service.id, await hoursFor(service.id)] as const),
  );

  return (
    <>
      <PageHeader
        back={{ href: '/admin/bookings', label: 'Bookings' }}
        title="Hours and closed days"
        text="When customers can book. Changes apply to new bookings only: bookings already made keep their time."
      />
      <div className="grid gap-4 lg:gap-6">
        <Panel title="Opening hours and slots">
          <p className="text-muted type-small">
            Each row is a stretch of time cut into slots. &ldquo;Cars at once&rdquo; is how many bookings one
            slot takes. Add a second row for a break, such as Friday prayers.
          </p>
          <HoursEditor
            scopes={[
              { id: null, name: 'All services (general hours)' },
              ...services.map((service) => ({ id: service.id, name: service.name })),
            ]}
            hours={{ all: general, ...Object.fromEntries(own) }}
          />
        </Panel>
        <Panel title="Closed days and holidays">
          <ClosedDays
            today={pakistanDay(new Date())}
            days={closed.map((item) => {
              const day = item.date.toISOString().slice(0, 10);
              return { id: item.id, day, label: dayLabel.format(item.date), reason: item.reason };
            })}
          />
        </Panel>
        <Panel title="Booking rules">
          <BookingRulesForm rules={{ ...rules, staffEmail: rules.staffEmail ?? '' }} />
        </Panel>
        <Panel title="Calendar colours">
          <ServiceColours services={services.map(({ id, name, colour }) => ({ id, name, colour }))} />
        </Panel>
      </div>
    </>
  );
}
