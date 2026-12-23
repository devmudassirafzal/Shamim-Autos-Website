import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ProductForm } from '@/components/admin/products/ProductForm';
import { PageHeader } from '@/components/admin/ui';
import { can } from '@/lib/admin-roles';
import {
  brandOptions,
  categoryOptions,
  productChips,
  productForForm,
  vehicleOptions,
} from '@/server/admin/products';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Edit product' };

export default async function EditProductPage({ params }: PageProps<'/admin/products/[id]'>) {
  const { id } = await params;
  const admin = await requireAdmin('catalogue', `/admin/products/${id}`);
  const product = await productForForm(id);
  if (!product) notFound();
  const { deleted, isDemo, ...initial } = product;
  const [categories, brands, vehicles, related] = await Promise.all([
    categoryOptions(),
    brandOptions(),
    vehicleOptions(),
    productChips(initial.relatedIds),
  ]);
  // Cost prices never reach a browser whose role may not see them.
  if (!can(admin.role, 'money')) for (const variant of initial.variants) variant.cost = '';
  return (
    <>
      <PageHeader title={initial.name} back={{ href: '/admin/products', label: 'Products' }} />
      <ProductForm
        key={id}
        initial={initial}
        categories={categories}
        brands={brands}
        vehicles={vehicles}
        related={related}
        canSeeCost={can(admin.role, 'money')}
        meta={{ slug: initial.slug, isDemo, deleted }}
      />
    </>
  );
}
