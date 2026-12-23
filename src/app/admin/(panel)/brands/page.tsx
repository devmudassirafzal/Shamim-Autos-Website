import type { Metadata } from 'next';
import { BrandsManager } from '@/components/admin/catalogue/BrandsManager';
import { PageHeader } from '@/components/admin/ui';
import { brandList } from '@/server/admin/brands';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Brands' };

export default async function BrandsPage() {
  await requireAdmin('catalogue', '/admin/brands');
  const brands = await brandList();
  return (
    <>
      <PageHeader title="Brands" text="Brands shown on products and in the shop's brand filter." />
      <BrandsManager brands={brands} />
    </>
  );
}
