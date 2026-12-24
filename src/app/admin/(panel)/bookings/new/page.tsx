import type { Metadata } from 'next';
import { WalkInForm } from '@/components/admin/bookings/WalkInForm';
import { Empty, PageHeader } from '@/components/admin/ui';
import { pakistanDay } from '@/lib/slots';
import { bookableServices } from '@/server/admin/bookings';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'New booking' };

export default async function NewBookingPage() {
  await requireAdmin('bookings', '/admin/bookings/new');
  const services = (await bookableServices()).filter((service) => service.isActive);
  return (
    <>
      <PageHeader
        back={{ href: '/admin/bookings', label: 'Bookings' }}
        title="New booking"
        text="For a customer at the counter or on the phone. The time is held straight away."
      />
      {services.length ? (
        <div className="max-w-3xl">
          <WalkInForm
            services={services.map(({ id, name, packages }) => ({ id, name, packages }))}
            today={pakistanDay(new Date())}
          />
        </div>
      ) : (
        <Empty title="No services take bookings" text="Turn on a bookable service first." />
      )}
    </>
  );
}
