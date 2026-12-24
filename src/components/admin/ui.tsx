import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Building blocks shared by every admin page. Server components: no JavaScript is sent for them.

export function PageHeader({
  title,
  text,
  actions,
  back,
}: {
  title: string;
  text?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="grid min-w-0 gap-1">
        {back && (
          <Link href={back.href} className="text-muted type-small hover:text-fg">
            ← {back.label}
          </Link>
        )}
        <h1 className="type-h2">{title}</h1>
        {text && <p className="max-w-2xl text-muted type-body">{text}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  action,
  className,
  children,
  ...props
}: Omit<ComponentProps<'section'>, 'title'> & { title?: ReactNode; action?: ReactNode }) {
  return (
    <section
      className={cn(
        'grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 rounded-card border border-line bg-surface p-4 sm:p-5',
        className,
      )}
      {...props}
    >
      {(title || action) && (
        <div className="flex items-center justify-between gap-3">
          {title && <h2 className="type-h4">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** A small mono label, used for column headings and status tags. */
export const Tag = ({
  tone = 'muted',
  children,
}: {
  tone?: 'muted' | 'good' | 'warn' | 'bad' | 'info';
  children: ReactNode;
}) => (
  <span
    className={cn(
      'inline-flex h-6 items-center rounded-pill border px-2 type-mono-label whitespace-nowrap',
      tone === 'muted' && 'border-line-strong text-muted',
      tone === 'good' && 'border-accent-ink/40 text-accent-ink',
      tone === 'warn' && 'border-warn-ink/50 text-warn-ink',
      tone === 'bad' && 'border-danger-ink/50 text-danger-ink',
      tone === 'info' && 'border-fg/30 text-fg',
    )}
  >
    {children}
  </span>
);

/** Wide tables scroll sideways inside this on phones, never the whole page. */
export const TableWrap = ({ children, label }: { children: ReactNode; label: string }) => (
  <div
    role="region"
    aria-label={label}
    tabIndex={0}
    className="relative -mx-4 overflow-x-auto px-4 outline-none sm:mx-0 sm:px-0"
  >
    {children}
  </div>
);

export const tableClasses = {
  table: 'w-full min-w-[640px] border-collapse text-left type-small',
  head: 'border-b border-line text-muted type-mono-label [&_th]:px-3 [&_th]:py-2 [&_th]:font-normal',
  row: 'border-b border-line last:border-0 hover:bg-hover/50 [&_td]:px-3 [&_td]:py-3 [&_td]:align-middle',
};

export function Empty({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-card border border-dashed border-line-strong p-8 text-center">
      <p className="font-display font-bold">{title}</p>
      {text && <p className="max-w-md text-muted type-small">{text}</p>}
      {action}
    </div>
  );
}

/** Filter chips that are plain links, so filters work without JavaScript and can be shared. */
export function FilterLinks({
  items,
  label,
}: {
  items: { href: string; label: string; active: boolean; count?: number }[];
  label: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? 'page' : undefined}
          className={cn(
            'inline-flex h-9 items-center gap-2 rounded-pill border px-3 transition-colors duration-fast type-small',
            item.active
              ? 'border-neon bg-neon/10 text-fg'
              : 'border-line-strong text-muted hover:border-fg hover:text-fg',
          )}
        >
          {item.label}
          {item.count !== undefined && <span className="type-mono-label">{item.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** A number with its label, for summaries that link nowhere. */
export const Stat = ({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) => (
  <div className="grid content-start gap-1 rounded-card border border-line bg-surface p-4">
    <span className="type-mono-label text-muted">{label}</span>
    <span className="type-h3 tabular-nums">{value}</span>
    {note && <span className="text-muted type-small">{note}</span>}
  </div>
);
