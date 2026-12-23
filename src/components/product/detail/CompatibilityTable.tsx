'use client';

import { Search } from 'lucide-react';
import { useState } from 'react';
import { yearRange } from '@/lib/fitment';

type Row = {
  id: string;
  make: string;
  model: string;
  variant: string | null;
  yearFrom: number;
  yearTo: number | null;
  note: string | null;
};

export function CompatibilityTable({ rows }: { rows: Row[] }) {
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((row) => {
    const text =
      `${row.make} ${row.model} ${row.variant ?? ''} ${row.yearFrom} ${row.yearTo ?? ''}`.toLowerCase();
    return words.every(
      (word) =>
        text.includes(word) ||
        (/^\d{4}$/.test(word) && Number(word) >= row.yearFrom && Number(word) <= (row.yearTo ?? 9999)),
    );
  });

  return (
    <div className="grid gap-4">
      {rows.length > 6 && (
        <div className="relative max-w-sm">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <label htmlFor="compat-search" className="sr-only">
            Search compatible cars
          </label>
          <input
            id="compat-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search, e.g. Corolla 2018"
            className="h-12 w-full rounded-pill border border-control bg-surface pr-4 pl-11 type-body focus-visible:border-accent-ink focus-visible:shadow-glow-md focus-visible:outline-none"
          />
        </div>
      )}
      {/* Focusable so keyboard users can scroll it sideways on small screens. */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Compatible cars table"
        className="overflow-x-auto rounded-card border border-line focus-visible:shadow-glow-md focus-visible:outline-none"
      >
        <table className="w-full min-w-[32rem] text-left type-small">
          <caption className="sr-only">Cars this part is listed for</caption>
          <thead className="bg-surface">
            <tr className="border-b border-line">
              {['Make', 'Model', 'Variant', 'Years', 'Note'].map((heading) => (
                <th key={heading} scope="col" className="px-4 py-3 font-normal type-mono-label text-muted">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">{row.make}</td>
                <td className="px-4 py-3 font-medium">{row.model}</td>
                <td className="px-4 py-3 text-muted">{row.variant ?? 'All'}</td>
                <td className="px-4 py-3 font-mono tabular-nums">{yearRange(row.yearFrom, row.yearTo)}</td>
                <td className="px-4 py-3 text-muted">{row.note ?? ''}</td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  No listed car matches “{query}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
