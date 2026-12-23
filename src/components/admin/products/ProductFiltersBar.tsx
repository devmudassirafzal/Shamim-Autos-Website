'use client';

import { Search, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useRef, useTransition } from 'react';
import { controlClasses } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import type { ProductFilters } from '@/server/admin/products';

type Option = { id: string; name: string; depth?: number };

const select = cn(controlClasses, 'h-10 w-full px-3 type-small sm:w-auto');

/**
 * The filters are a plain GET form: they work before the script loads and the address can be shared.
 * With the script, a change applies straight away.
 */
export function ProductFiltersBar({
  filters,
  categories,
  brands,
  sorts,
}: {
  filters: ProductFilters;
  categories: Option[];
  brands: Option[];
  sorts: { value: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();

  const apply = () => {
    const data = new FormData(form.current!);
    const query = new URLSearchParams();
    for (const [key, value] of data)
      if (typeof value === 'string' && value.trim() && !(key === 'size' && value === '25'))
        query.set(key, value.trim());
    start(() => router.push(query.size ? `${pathname}?${query}` : pathname));
  };
  const active = Boolean(
    filters.q || filters.status || filters.category || filters.brand || filters.stock || filters.featured,
  );

  return (
    <form
      ref={form}
      action={pathname}
      role="search"
      aria-label="Filter products"
      aria-busy={pending || undefined}
      onSubmit={(event) => {
        event.preventDefault();
        apply();
      }}
      onChange={(event) => {
        const target = event.target as unknown as HTMLInputElement;
        if (target.tagName === 'SELECT' || target.type === 'checkbox') apply();
      }}
      className={cn(
        'mb-4 grid gap-3 rounded-card border border-line bg-surface p-3 transition-opacity sm:flex sm:flex-wrap sm:items-center',
        pending && 'opacity-70',
      )}
    >
      <div className="relative min-w-0 sm:min-w-64 sm:flex-1">
        <label htmlFor="product-q" className="sr-only">
          Search products
        </label>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        />
        <input
          id="product-q"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Name, SKU or part number"
          className={cn(controlClasses, 'h-10 pr-3 pl-9 type-small')}
        />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        <label className="sr-only" htmlFor="product-status">
          Status
        </label>
        <select id="product-status" name="status" defaultValue={filters.status ?? ''} className={select}>
          <option value="">Any status</option>
          <option value="ACTIVE">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
          <option value="DELETED">Deleted</option>
        </select>
        <label className="sr-only" htmlFor="product-category">
          Category
        </label>
        <select
          id="product-category"
          name="category"
          defaultValue={filters.category ?? ''}
          className={select}
        >
          <option value="">Any category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {'\u2003'.repeat(category.depth ?? 0)}
              {category.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="product-brand">
          Brand
        </label>
        <select id="product-brand" name="brand" defaultValue={filters.brand ?? ''} className={select}>
          <option value="">Any brand</option>
          {brands.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="product-stock">
          Stock
        </label>
        <select id="product-stock" name="stock" defaultValue={filters.stock ?? ''} className={select}>
          <option value="">Any stock</option>
          <option value="low">Low on stock</option>
          <option value="out">Out of stock</option>
        </select>
        <label className="sr-only" htmlFor="product-sort">
          Sort by
        </label>
        <select id="product-sort" name="sort" defaultValue={filters.sort} className={select}>
          {sorts.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="product-size">
          Rows per page
        </label>
        <select id="product-size" name="size" defaultValue={String(filters.size)} className={select}>
          <option value="25">25 a page</option>
          <option value="50">50 a page</option>
          <option value="100">100 a page</option>
        </select>
      </div>
      <label className="flex h-10 items-center gap-2 px-1 type-small">
        <input
          type="checkbox"
          name="featured"
          value="1"
          defaultChecked={filters.featured}
          className="size-4 accent-[var(--color-neon)]"
        />
        Featured only
      </label>
      <noscript>
        <button type="submit" className="h-10 rounded-control border border-line-strong px-4 type-small">
          Apply
        </button>
      </noscript>
      {active && (
        <button
          type="button"
          onClick={() => {
            form.current?.reset();
            start(() => router.push(pathname));
          }}
          className="inline-flex h-10 items-center gap-1 rounded-control px-3 text-muted type-small hover:text-fg"
        >
          <X aria-hidden className="size-4" /> Clear filters
        </button>
      )}
    </form>
  );
}
