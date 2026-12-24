import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader, Panel, Tag } from '@/components/admin/ui';
import { formatPaisa } from '@/lib/money';
import { listServicesAdmin } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Services' };

export default async function ServicesContentPage() {
  await requireAdmin('content', '/admin/content/services');
  const services = await listServicesAdmin();
  return (
    <>
      <PageHeader
        back={{ href: '/admin/content', label: 'Content' }}
        title="Services"
        text="Working hours and slots are under Bookings, Hours and closed days."
      />
      <Panel>
        <ul className="grid gap-2">
          {services.map((service) => (
            <li key={service.id}>
              <Link
                href={`/admin/content/services/${service.slug}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-4 py-3 hover:border-line-strong"
              >
                <span className="font-medium">{service.name}</span>
                <span className="flex items-center gap-3 text-muted type-small">
                  {service.fromPricePaisa !== null && <span>From {formatPaisa(service.fromPricePaisa)}</span>}
                  <span>
                    {service._count.packages} package{service._count.packages === 1 ? '' : 's'}
                  </span>
                  {!service.isActive && <Tag>Hidden</Tag>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
