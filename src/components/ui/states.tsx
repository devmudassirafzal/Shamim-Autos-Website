import { type LucideIcon, PackageOpen, TriangleAlert } from 'lucide-react';
import { type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type StateProps = {
  title: string;
  description: string;
  icon?: LucideIcon;
  action?: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
};

function Panel({
  title,
  description,
  icon: Icon = PackageOpen,
  action,
  as: Tag = 'h3',
  danger,
}: StateProps & { danger?: boolean }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-card border border-line bg-surface texture-grid px-6 py-16 text-center">
      <span
        className={cn(
          'grid size-16 place-items-center rounded-pill border border-line-strong bg-raised',
          danger ? 'text-danger-ink' : 'text-accent-ink',
        )}
      >
        <Icon className="size-7" aria-hidden />
      </span>
      <Tag className={Tag === 'h1' ? 'text-chrome type-h1' : 'type-h3'}>{title}</Tag>
      <p className="max-w-md text-muted type-body">{description}</p>
      {action && <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export const EmptyState = (props: StateProps) => <Panel {...props} />;

export const ErrorState = (props: StateProps) => (
  <div role="alert">
    <Panel icon={TriangleAlert} danger {...props} />
  </div>
);

/** Size it with className so it matches the content that will replace it. */
export const Skeleton = ({ className, ...props }: ComponentProps<'div'>) => (
  <div
    aria-hidden
    className={cn(
      'relative overflow-hidden rounded-card bg-hover after:absolute after:inset-0 after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-fg/8 after:to-transparent',
      className,
    )}
    {...props}
  />
);
