import type { Metadata } from 'next';
import { CategoryHero } from '@/components/shop/CategoryHero';
import { DepartmentTabs } from '@/components/shop/DepartmentTabs';
import { ShopView } from '@/components/shop/ShopView';
import { parseFilters, type SearchParams } from '@/lib/shop-filters';
import { vehicleLabel, vehicleParams } from '@/lib/vehicle';
import { getSavedVehicle } from '@/server/vehicle';

type Props = { searchParams: Promise<SearchParams> };

export const metadata: Metadata = {
  title: 'Shop car parts and decoration',
  description:
    'Spare parts, oils, lighting, interior and exterior styling for cars in Pakistan. Choose your car to see what fits. Delivery across Pakistan.',
  alternates: { canonical: '/shop' },
};

export default async function ShopPage({ searchParams }: Props) {
  const [params, savedVehicle] = await Promise.all([searchParams, getSavedVehicle()]);
  const filters = parseFilters(params);
  const carQuery = filters.vehicle ? new URLSearchParams(vehicleParams(filters.vehicle)).toString() : '';
  const vehicle = filters.vehicle ?? savedVehicle;

  return (
    <div className="container-page grid gap-8 py-8 sm:py-12">
      <CategoryHero
        title={vehicle ? `Parts for the ${vehicleLabel(vehicle)}` : 'Shop everything'}
        eyebrow="The full catalogue"
        description="Spare parts for servicing and repairs, and decoration to make your car your own. Choose your car and we show only what fits."
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Shop' }]}
        iconSlug="exterior-styling"
      />
      <DepartmentTabs active="all" query={carQuery} />
      <ShopView
        filters={filters}
        basePath="/shop"
        categoryPath={null}
        categoryName={null}
        savedVehicle={savedVehicle}
      />
    </div>
  );
}
