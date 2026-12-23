import type { Metadata } from 'next';
import { VehiclesManager } from '@/components/admin/catalogue/VehiclesManager';
import { PageHeader } from '@/components/admin/ui';
import { requireAdmin } from '@/server/admin/session';
import { vehicleTree } from '@/server/admin/vehicles';

export const metadata: Metadata = { title: 'Vehicles' };

export default async function VehiclesPage() {
  await requireAdmin('catalogue', '/admin/vehicles');
  const makes = await vehicleTree();
  return (
    <>
      <PageHeader
        title="Vehicles"
        text="The makes, models and variants customers pick from, and products list as fits. Hide a car to take it out of the picker without touching products."
      />
      <VehiclesManager makes={makes} />
    </>
  );
}
