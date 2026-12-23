'use client';

import { ChevronDown, LayoutGrid, List } from 'lucide-react';
import { type Sort, SORTS } from '@/lib/shop-filters';
import { cn } from '@/lib/utils';
import { type FilterNavProps, useFilterNav } from './use-filter-nav';

export function Toolbar({ children, ...nav }: FilterNavProps & { children?: React.ReactNode }) {
  const { filters, apply } = useFilterNav(nav);
  const sorts = (Object.keys(SORTS) as Sort[]).filter((sort) => sort !== 'relevance' || filters.q);

  return (
    <div className="flex flex-wrap items-center gap-3">
      {children}
      <div className="ml-auto flex items-center gap-2">
        <label htmlFor="sort" className="text-muted type-small max-sm:sr-only">
          Sort by
        </label>
        {/* Native select: no menu library to load, and phones show their own picker. */}
        <div className="relative">
          <select
            id="sort"
            value={filters.sort}
            onChange={(event) => apply({ sort: event.target.value as Sort })}
            className="h-11 min-w-44 appearance-none rounded-control border border-control bg-surface pr-10 pl-4 text-fg transition-[border-color,box-shadow] duration-fast type-body hover:border-fg focus-visible:border-accent-ink focus-visible:shadow-glow-md focus-visible:outline-none"
          >
            {sorts.map((sort) => (
              <option key={sort} value={sort}>
                {SORTS[sort]}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted"
          />
        </div>
        <div
          role="group"
          aria-label="Layout"
          className="flex rounded-pill border border-control p-0.5 max-sm:hidden"
        >
          {(['grid', 'list'] as const).map((view) => {
            const Icon = view === 'grid' ? LayoutGrid : List;
            return (
              <button
                key={view}
                type="button"
                aria-pressed={filters.view === view}
                aria-label={view === 'grid' ? 'Show as grid' : 'Show as list'}
                onClick={() => apply({ view, page: filters.page })}
                className={cn(
                  'grid size-10 place-items-center rounded-pill transition-colors',
                  filters.view === view ? 'bg-neon text-void' : 'text-muted hover:text-fg',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
