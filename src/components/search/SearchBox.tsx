'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRecentSearches } from '@/stores/lists';

/** The search field on the results page. A plain form, so it works before scripts load too. */
export function SearchBox({ defaultValue }: { defaultValue: string }) {
  const router = useRouter();
  const addRecent = useRecentSearches((state) => state.add);
  return (
    <form
      role="search"
      action="/search"
      onSubmit={(event) => {
        event.preventDefault();
        const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
        if (!q) return;
        addRecent(q);
        router.push(`/search?q=${encodeURIComponent(q)}`);
      }}
      className="relative max-w-2xl"
    >
      <label htmlFor="search-page-q" className="sr-only">
        Search for parts and decoration
      </label>
      <Search
        className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        key={defaultValue}
        id="search-page-q"
        name="q"
        type="search"
        defaultValue={defaultValue}
        maxLength={100}
        placeholder="Part name, part number, brand or car"
        className="h-14 w-full rounded-pill border border-control bg-surface pr-32 pl-14 type-body-lg focus-visible:border-accent-ink focus-visible:shadow-glow-md focus-visible:outline-none"
      />
      <button
        type="submit"
        className="absolute top-1.5 right-1.5 h-11 rounded-pill bg-neon px-6 font-display font-bold text-void hover:bg-neon-light"
      >
        Search
      </button>
    </form>
  );
}
