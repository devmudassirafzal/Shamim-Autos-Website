import type { Metadata } from 'next';
import { RemoveDemo } from '@/components/admin/RemoveDemo';
import { PageHeader, Panel } from '@/components/admin/ui';
import { demoCounts } from '@/server/admin/demo';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Demo data' };

const LABELS: [keyof Awaited<ReturnType<typeof demoCounts>>, string][] = [
  ['products', 'Products, with their options, pictures and stock history'],
  ['reviews', 'Reviews of demo products or by demo customers'],
  ['brands', 'Brands (a brand your own products use is kept)'],
  ['customers', 'Customers'],
  ['coupons', 'Coupons'],
  ['packages', 'Service packages'],
  ['addons', 'Service extras'],
  ['gallery', 'Service gallery pictures'],
  ['lookbook', 'Lookbook looks'],
  ['oil', 'Oil Finder suggestions'],
];

export default async function DemoDataPage() {
  await requireAdmin('demo', '/admin/demo-data');
  const counts = await demoCounts();
  const total = LABELS.reduce((sum, [key]) => (key === 'reviews' ? sum : sum + counts[key]), 0);
  return (
    <>
      <PageHeader
        title="Demo data"
        text="The shop started with sample records so every page could be seen working. Delete them once your own products are in."
      />
      <Panel title={total ? `${total} demo records` : 'No demo data left'}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {LABELS.map(([key, label]) => (
            <li
              key={key}
              className="flex items-baseline justify-between gap-3 rounded-control border border-line px-4 py-3 type-small"
            >
              <span>{label}</span>
              <span className="font-mono tabular-nums">{counts[key]}</span>
            </li>
          ))}
        </ul>
        <p className="text-muted type-small">
          Kept: orders and bookings (they keep their own copy of names and prices), categories, cars,
          services, payment accounts, delivery charges, settings and staff accounts.
        </p>
        <div>
          <RemoveDemo total={total} />
        </div>
      </Panel>
    </>
  );
}
