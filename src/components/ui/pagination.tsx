import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Always shows the first, last and current pages with one neighbour each side. */
export function pageList(page: number, total: number): (number | 'gap')[] {
  const wanted = [1, page - 1, page, page + 1, total].filter((n) => n >= 1 && n <= total);
  const pages = [...new Set(wanted)].sort((a, b) => a - b);
  return pages.flatMap((n, i) => {
    const previous = pages[i - 1];
    if (previous === undefined || n - previous === 1) return [n];
    return n - previous === 2 ? [n - 1, n] : ['gap' as const, n];
  });
}

const cell =
  'type-small grid size-11 place-items-center rounded-pill border border-transparent transition-colors duration-fast hover:border-control';

type PaginationProps = { page: number; total: number; hrefFor: (page: number) => string };

export function Pagination({ page, total, hrefFor }: PaginationProps) {
  if (total <= 1) return null;
  const step = (to: number, label: string, Icon: typeof ChevronLeft) =>
    to < 1 || to > total ? (
      <span className={cn(cell, 'pointer-events-none opacity-45')} aria-hidden>
        <Icon className="size-5" />
      </span>
    ) : (
      <Link href={hrefFor(to)} aria-label={label} className={cell}>
        <Icon className="size-5" aria-hidden />
      </Link>
    );

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center gap-1">
      {step(page - 1, 'Previous page', ChevronLeft)}
      {pageList(page, total).map((item, index) =>
        item === 'gap' ? (
          <span key={`gap-${index}`} className="grid h-11 w-6 place-items-center text-muted">
            …
          </span>
        ) : (
          <Link
            key={item}
            href={hrefFor(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? 'page' : undefined}
            className={cn(cell, item === page && 'border-neon bg-neon font-bold text-void')}
          >
            {item}
          </Link>
        ),
      )}
      {step(page + 1, 'Next page', ChevronRight)}
    </nav>
  );
}
