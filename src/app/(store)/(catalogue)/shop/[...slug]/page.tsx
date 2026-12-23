import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CategoryHero } from '@/components/shop/CategoryHero';
import { CategorySeo } from '@/components/shop/CategorySeo';
import { DepartmentTabs } from '@/components/shop/DepartmentTabs';
import { ShopView } from '@/components/shop/ShopView';
import { fallbackDescription } from '@/config/category-content';
import { parseFilters, type SearchParams } from '@/lib/shop-filters';
import { vehicleParams } from '@/lib/vehicle';
import { getCategory } from '@/server/catalogue';
import { getSavedVehicle } from '@/server/vehicle';

type Props = { params: Promise<{ slug: string[] }>; searchParams: Promise<SearchParams> };

const pathOf = async (params: Props['params']) =>
  (await params).slug.map((part) => decodeURIComponent(part).toLowerCase()).join('/');

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = await pathOf(params);
  const category = await getCategory(path);
  if (!category) return { title: 'Page not found', robots: { index: false } };
  const description =
    category.description ?? fallbackDescription(category.name, category.parent?.name ?? null);
  return {
    title: category.parent ? `${category.name} | ${category.parent.name}` : category.name,
    description,
    alternates: { canonical: `/shop/${category.path}` },
    openGraph: { title: category.name, description, url: `/shop/${category.path}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const path = await pathOf(params);
  const [category, query, savedVehicle] = await Promise.all([
    getCategory(path),
    searchParams,
    getSavedVehicle(),
  ]);
  if (!category) notFound();

  const filters = parseFilters(query);
  const department = category.ancestors[0]?.path ?? category.path;
  const carQuery = filters.vehicle ? new URLSearchParams(vehicleParams(filters.vehicle)).toString() : '';
  // The top category below the department picks the artwork: spare-parts/brake-system/... uses brake-system.
  const iconSlug = category.path.split('/')[1] ?? category.path;

  return (
    <div className="container-page grid gap-8 py-8 sm:py-12">
      <CategoryHero
        title={category.name}
        eyebrow={category.type === 'PARTS' ? 'Spare parts' : 'Decoration'}
        description={
          category.description ?? fallbackDescription(category.name, category.parent?.name ?? null)
        }
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Shop', href: '/shop' },
          ...category.ancestors.map((ancestor) => ({ label: ancestor.name, href: `/shop/${ancestor.path}` })),
          { label: category.name },
        ]}
        iconSlug={iconSlug}
        imageUrl={category.imageUrl}
        chips={category.children.map((child) => ({
          name: child.name,
          href: `/shop/${child.path}${carQuery ? `?${carQuery}` : ''}`,
        }))}
      />
      <DepartmentTabs active={department === 'decoration' ? 'decoration' : 'spare-parts'} query={carQuery} />
      <ShopView
        filters={filters}
        basePath={`/shop/${category.path}`}
        categoryPath={category.path}
        categoryName={category.name}
        savedVehicle={savedVehicle}
      />
      <CategorySeo title={`About ${category.name.toLowerCase()}`} text={category.seoText} />
    </div>
  );
}
