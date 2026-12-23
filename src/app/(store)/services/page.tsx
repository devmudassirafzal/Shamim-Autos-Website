import type { Metadata } from 'next';
import { ServiceCard } from '@/components/services/ServiceParts';
import { SectionHeading } from '@/components/ui/section-heading';
import { getServices } from '@/server/services';

// Built once and refreshed every ten minutes, so new prices show without a deploy.
export const revalidate = 600;

export const metadata: Metadata = {
  title: 'Workshop services',
  description:
    'Oil change while you wait, lathe and turning work, and decoration fitting: lights, seat covers, wraps, body kits and Android panels.',
  alternates: { canonical: '/services' },
};

export default async function ServicesPage() {
  const services = await getServices();
  return (
    <div className="container-page grid gap-10 py-section sm:gap-12">
      <SectionHeading
        as="h1"
        eyebrow="Our workshop"
        title="Services"
        description="Book an oil change or a fitting online, or send us photos of the job for a turning quote."
      />
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {services.map((service, index) => (
          <ServiceCard key={service.slug} service={service} index={index} priority={index === 0} />
        ))}
      </div>
    </div>
  );
}
