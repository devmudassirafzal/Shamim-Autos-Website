'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Checkbox, Radio, RadioGroup, Slider, Switch } from '@/components/ui/choice';
import { VehicleFinder } from '@/components/vehicle/VehicleFinder';
import type { TreeNode } from '@/lib/category-tree';
import { formatPaisa } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { Facets } from '@/server/catalogue';
import { type FilterNavProps, useFilterNav } from './use-filter-nav';

type FilterPanelProps = FilterNavProps & {
  facets: Facets;
  tree: TreeNode[];
  /** Category the page shows. On the search page it comes from ?category=. */
  activeCategory: string | null;
};

const BRANDS_SHOWN = 8;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3 border-b border-line pb-6">
      <h3 className="type-mono-label text-muted">{title}</h3>
      {children}
    </section>
  );
}

export function FilterPanel({ facets, tree, activeCategory, ...nav }: FilterPanelProps) {
  const { filters, apply, hrefFor } = useFilterNav(nav);
  const [allBrands, setAllBrands] = useState(false);
  const brands = allBrands ? facets.brands : facets.brands.slice(0, BRANDS_SHOWN);
  const hasRefinement =
    filters.brands.length > 0 ||
    filters.condition !== null ||
    filters.minPrice !== null ||
    filters.maxPrice !== null ||
    filters.inStock ||
    filters.onSale;

  // Brands and prices differ between categories, so a category link drops them and keeps the rest.
  const categoryHref = (path: string | null) => {
    const reset = { brands: [], minPrice: null, maxPrice: null };
    if (nav.search) return hrefFor({ ...reset, category: path });
    const query = hrefFor(reset).split('?')[1];
    return `${path ? `/shop/${path}` : '/shop'}${query ? `?${query}` : ''}`;
  };

  return (
    <div className="grid gap-6">
      <Section title="Your car">
        <VehicleFinder size="compact" initial={filters.vehicle} />
      </Section>

      <Section title="Category">
        <CategoryList nodes={tree} active={activeCategory} hrefFor={categoryHref} />
      </Section>

      {facets.brands.length > 0 && (
        <Section title="Brand">
          <div className="grid">
            {brands.map((brand) => {
              const checked = filters.brands.includes(brand.slug);
              return (
                <div key={brand.slug} className="flex items-center justify-between gap-2">
                  <Checkbox
                    label={brand.name}
                    checked={checked}
                    onCheckedChange={(value) =>
                      apply({
                        brands: value
                          ? [...filters.brands, brand.slug]
                          : filters.brands.filter((item) => item !== brand.slug),
                      })
                    }
                  />
                  <span className="text-muted tabular-nums type-small">{brand.count}</span>
                </div>
              );
            })}
          </div>
          {facets.brands.length > BRANDS_SHOWN && (
            <button
              type="button"
              onClick={() => setAllBrands((value) => !value)}
              className="justify-self-start py-2 font-medium text-accent-ink type-small hover:underline"
            >
              {allBrands ? 'Show fewer brands' : `Show all ${facets.brands.length} brands`}
            </button>
          )}
        </Section>
      )}

      {(facets.hasUsed || filters.condition) && (
        <Section title="Condition">
          <RadioGroup
            value={filters.condition ?? 'any'}
            onValueChange={(value) =>
              apply({ condition: value === 'any' ? null : (value as 'new' | 'used') })
            }
          >
            <Radio value="any" label="Any" />
            <Radio value="new" label="New" />
            <Radio value="used" label="Used or reconditioned" />
          </RadioGroup>
        </Section>
      )}

      {facets.price && facets.price.max > facets.price.min && (
        <Section title="Price">
          <PriceRange
            key={`${filters.minPrice}-${filters.maxPrice}-${facets.price.min}-${facets.price.max}`}
            bounds={facets.price}
            min={filters.minPrice}
            max={filters.maxPrice}
            onCommit={(min, max) =>
              apply({
                minPrice: min <= facets.price!.min ? null : min,
                maxPrice: max >= facets.price!.max ? null : max,
              })
            }
          />
        </Section>
      )}

      <Section title="Availability">
        <Switch
          label="In stock only"
          checked={filters.inStock}
          onCheckedChange={(inStock) => apply({ inStock })}
        />
        <Switch label="On sale" checked={filters.onSale} onCheckedChange={(onSale) => apply({ onSale })} />
      </Section>

      {hasRefinement && (
        <button
          type="button"
          onClick={() =>
            apply({
              brands: [],
              condition: null,
              minPrice: null,
              maxPrice: null,
              inStock: false,
              onSale: false,
            })
          }
          className="justify-self-start py-2 font-medium text-accent-ink hover:underline"
        >
          Clear all filters
        </button>
      )}
    </div>
  );
}

function CategoryList({
  nodes,
  active,
  hrefFor,
  depth = 0,
}: {
  nodes: TreeNode[];
  active: string | null;
  hrefFor: (path: string | null) => string;
  depth?: number;
}) {
  return (
    <ul className={cn('grid', depth > 0 && 'border-l border-line pl-3')}>
      {depth === 0 && (
        <li>
          <Link
            prefetch={false}
            href={hrefFor(null)}
            aria-current={active === null ? 'page' : undefined}
            className="flex min-h-10 items-center type-small hover:text-accent-ink aria-[current=page]:font-bold aria-[current=page]:text-accent-ink"
          >
            Everything
          </Link>
        </li>
      )}
      {nodes.map((node) => {
        const open = active !== null && (active === node.path || active.startsWith(`${node.path}/`));
        return (
          <li key={node.path}>
            <Link
              prefetch={false}
              href={hrefFor(node.path)}
              aria-current={active === node.path ? 'page' : undefined}
              className={cn(
                'flex min-h-10 items-center type-small hover:text-accent-ink aria-[current=page]:font-bold aria-[current=page]:text-accent-ink',
                depth === 0 && 'font-medium',
                open && 'text-fg',
                !open && depth > 0 && 'text-muted',
              )}
            >
              {node.name}
            </Link>
            {/* Departments always show their categories; deeper levels open along the current path. */}
            {(depth === 0 || open) && node.children.length > 0 && (
              <CategoryList nodes={node.children} active={active} hrefFor={hrefFor} depth={depth + 1} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PriceRange({
  bounds,
  min,
  max,
  onCommit,
}: {
  bounds: { min: number; max: number };
  min: number | null;
  max: number | null;
  onCommit: (min: number, max: number) => void;
}) {
  const [value, setValue] = useState([min ?? bounds.min, max ?? bounds.max]);
  const step = bounds.max - bounds.min > 20_000 ? 500 : 100;
  return (
    <div className="grid gap-1">
      <p className="tabular-nums type-small" aria-live="polite">
        {formatPaisa(value[0]! * 100)} to {formatPaisa(value[1]! * 100)}
      </p>
      <Slider
        min={bounds.min}
        max={bounds.max}
        step={step}
        minStepsBetweenThumbs={1}
        value={value}
        onValueChange={setValue}
        onValueCommit={([low, high]) => onCommit(low!, high!)}
        thumbLabels={['Lowest price', 'Highest price']}
      />
    </div>
  );
}
