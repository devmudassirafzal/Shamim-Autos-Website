import type { Metadata } from 'next';
import Link from 'next/link';
import { SearchBox } from '@/components/search/SearchBox';
import { ShopView } from '@/components/shop/ShopView';
import { DEPARTMENTS, categoryHref } from '@/config/categories';
import { POPULAR_SEARCHES } from '@/config/search';
import { parseFilters, type SearchParams } from '@/lib/shop-filters';
import { allowRequest } from '@/server/rate-limit';
import { getSavedVehicle } from '@/server/vehicle';

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = parseFilters(await searchParams, { search: true });
  // Result pages change all the time, so they stay out of search engines.
  return { title: q ? `Search: ${q}` : 'Search', robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }: Props) {
  const [params, savedVehicle] = await Promise.all([searchParams, getSavedVehicle()]);
  const filters = parseFilters(params, { search: true });
  const allowed = !filters.q || (await allowRequest('search'));

  return (
    <div className="container-page grid gap-8 py-8 sm:py-12">
      <header className="grid gap-4">
        <h1 className="type-h1">{filters.q ? <>Results for “{filters.q}”</> : 'Search the shop'}</h1>
        <SearchBox defaultValue={filters.q} />
      </header>
      {!allowed ? (
        <p role="alert" className="rounded-card border border-line bg-surface p-6 type-body">
          That was a lot of searches in a short time. Please wait a minute and try again.
        </p>
      ) : filters.q ? (
        <ShopView
          filters={filters}
          basePath="/search"
          search
          categoryPath={null}
          categoryName={null}
          savedVehicle={savedVehicle}
        />
      ) : (
        <div className="grid gap-10">
          <section aria-labelledby="popular" className="grid gap-4">
            <h2 id="popular" className="type-h3">
              Popular searches
            </h2>
            <ul className="flex flex-wrap gap-2">
              {POPULAR_SEARCHES.map((term) => (
                <li key={term}>
                  <Link
                    href={`/search?q=${encodeURIComponent(term)}`}
                    className="inline-flex h-11 items-center rounded-pill border border-line-strong bg-surface px-4 font-medium type-small hover:border-neon"
                  >
                    {term}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          {DEPARTMENTS.map((department) => (
            <section key={department.slug} aria-labelledby={`dept-${department.slug}`} className="grid gap-4">
              <h2 id={`dept-${department.slug}`} className="type-h3">
                <Link href={categoryHref(department.slug)} className="hover:text-accent-ink">
                  {department.name}
                </Link>
              </h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {department.children.map((child) => (
                  <li key={child.slug}>
                    <Link
                      href={categoryHref(department.slug, child.slug)}
                      className="flex min-h-12 items-center rounded-card border border-line bg-surface px-4 font-medium type-small hover:border-line-strong hover:text-accent-ink"
                    >
                      {child.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
