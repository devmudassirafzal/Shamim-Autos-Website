import { Plus, Upload } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductFiltersBar } from '@/components/admin/products/ProductFiltersBar';
import { ProductsTable } from '@/components/admin/products/ProductsTable';
import { PageHeader } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import {
  brandOptions,
  categoryOptions,
  listProducts,
  productFilters,
  PRODUCT_SORTS,
} from '@/server/admin/products';
import { hrefWith } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Products' };

export default async function ProductsPage({ searchParams }: PageProps<'/admin/products'>) {
  await requireAdmin('catalogue', '/admin/products');
  const params = await searchParams;
  const filters = productFilters(params);
  const [{ rows, total, pages }, categories, brands] = await Promise.all([
    listProducts(filters),
    categoryOptions(),
    brandOptions(),
  ]);
  const base = '/admin/products';

  return (
    <>
      <PageHeader
        title="Products"
        text="Everything in the shop. Drafts are only visible here."
        actions={
          <>
            <Button variant="secondary" size="sm" asChild>
              <Link href="/admin/products/import">
                <Upload aria-hidden className="size-4" /> Import or export
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/admin/products/new">
                <Plus aria-hidden className="size-4" /> Add product
              </Link>
            </Button>
          </>
        }
      />
      <ProductFiltersBar
        key={JSON.stringify(filters)}
        filters={filters}
        categories={categories.map(({ id, name, depth }) => ({ id, name, depth }))}
        brands={brands}
        sorts={Object.entries(PRODUCT_SORTS).map(([value, sort]) => ({ value, label: sort.label }))}
      />
      <ProductsTable
        rows={rows}
        total={total}
        deletedView={filters.status === 'DELETED'}
        categories={categories.map(({ id, name, depth }) => ({ id, name, depth }))}
        sort={filters.sort}
        sortHref={(Object.keys(PRODUCT_SORTS) as (keyof typeof PRODUCT_SORTS)[]).reduce(
          (all, key) => ({ ...all, [key]: hrefWith(base, params, { sort: key }) }),
          {} as Record<keyof typeof PRODUCT_SORTS, string>,
        )}
      />
      {pages > 1 && (
        <div className="mt-6">
          <Pagination
            page={filters.page}
            total={pages}
            hrefFor={(to) => hrefWith(base, params, { page: String(to) })}
          />
        </div>
      )}
    </>
  );
}
