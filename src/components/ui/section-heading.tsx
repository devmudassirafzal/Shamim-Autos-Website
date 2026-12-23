import { type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type SectionHeadingProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
  align?: 'left' | 'center';
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  as: Tag = 'h2',
  align = 'left',
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'grid max-w-2xl gap-4',
        align === 'center' && 'mx-auto justify-items-center text-center',
        className,
      )}
    >
      {eyebrow && (
        <p className="flex items-center gap-3 type-mono-label text-accent-ink">
          <span aria-hidden className="h-3 w-1.5 -skew-x-[24deg] bg-neon" />
          {eyebrow}
        </p>
      )}
      <Tag className={cn('text-chrome', Tag === 'h1' ? 'type-h1' : 'type-h2')}>{title}</Tag>
      {description && <p className="text-muted type-body-lg">{description}</p>}
    </div>
  );
}
