import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A small trend line under a number. Decorative: the number itself is what is read out. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const width = 120;
  const height = 32;
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => [
    (index / (values.length - 1)) * width,
    height - 2 - (value / max) * (height - 4),
  ]);
  const line = points
    .map(([x, y], index) => `${index ? 'L' : 'M'}${x!.toFixed(1)},${y!.toFixed(1)}`)
    .join(' ');
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden
      className={cn('h-8 w-full', className)}
    >
      <path d={`${line} L${width},${height} L0,${height} Z`} className="fill-neon/10" />
      <path
        d={line}
        className="fill-none stroke-neon"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/** One dashboard number. The whole card opens the list it counts. */
export function Kpi({
  label,
  value,
  href,
  trend,
  note,
  alert,
}: {
  label: string;
  value: ReactNode;
  href: string;
  trend?: number[];
  note?: string;
  /** Draws attention when something is waiting. */
  alert?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        'group grid content-between gap-3 rounded-card border border-line bg-surface p-4 transition-[border-color,box-shadow] duration-base hover:border-neon/60 hover:shadow-glow-sm',
        alert && 'border-warn-ink/50',
      )}
    >
      <span className="flex items-start justify-between gap-2 text-muted type-small">
        {label}
        <ArrowUpRight
          aria-hidden
          className="size-4 shrink-0 opacity-0 transition-opacity duration-fast group-hover:opacity-100"
        />
      </span>
      <span className={cn('type-h2 tabular-nums', alert && 'text-warn-ink')}>{value}</span>
      {trend ? <Sparkline values={trend} /> : <span className="type-mono-label text-muted">{note}</span>}
    </Link>
  );
}
