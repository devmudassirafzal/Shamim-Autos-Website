import type { Metadata } from 'next';
import { ProductForm } from '@/components/admin/products/ProductForm';
import { PageHeader } from '@/components/admin/ui';
import { can } from '@/lib/admin-roles';
import { emptyVariant } from '@/schemas/admin-product';
import { brandOptions, categoryOptions, vehicleOptions } from '@/server/admin/products';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Add product' };

export default async function NewProductPage() {
  const admin = await requireAdmin('catalogue', '/admin/products/new');
  const [categories, brands, vehicles] = await Promise.all([
    categoryOptions(),
    brandOptions(),
    vehicleOptions(),
  ]);
  return (
    <>
      <PageHeader title="Add product" back={{ href: '/admin/products', label: 'Products' }} />
      <ProductForm
        initial={{
          id: '',
          name: '',
          slug: '',
          type: 'PARTS',
          categoryId: '',
          brandId: '',
          condition: 'NEW',
          status: 'DRAFT',
          isFeatured: false,
          summary: '',
          description: null,
          videoUrl: '',
          variants: [emptyVariant()],
          images: [],
          specs: [],
          isUniversal: false,
          compatibility: [],
          relatedIds: [],
          seoTitle: '',
          seoDescription: '',
        }}
        categories={categories}
        brands={brands}
        vehicles={vehicles}
        related={[]}
        canSeeCost={can(admin.role, 'money')}
      />
    </>
  );
}
