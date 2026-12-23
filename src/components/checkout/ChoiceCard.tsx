import type { LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type ChoiceCardProps = Omit<ComponentProps<'input'>, 'type' | 'title'> & {
  title: string;
  text: ReactNode;
  Icon: LucideIcon;
  aside?: ReactNode;
};

/** A large radio button. The whole card is the label, so it is easy to tap. */
export const ChoiceCard = ({ title, text, Icon, aside, disabled, ...props }: ChoiceCardProps) => (
  <label
    className={cn(
      'flex items-start gap-4 rounded-card border border-control bg-surface p-4 transition-[border-color,box-shadow] duration-base has-checked:border-accent-ink has-checked:shadow-glow-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
      disabled ? 'cursor-not-allowed' : 'cursor-pointer hover:border-fg',
    )}
  >
    <input type="radio" disabled={disabled} className="peer sr-only" {...props} />
    <span
      aria-hidden
      className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-pill border border-control bg-surface peer-checked:border-neon-deep peer-checked:bg-neon [&>span]:opacity-0 peer-checked:[&>span]:opacity-100"
    >
      <span className="size-2.5 rounded-pill bg-void" />
    </span>
    <span className="grid grow gap-0.5">
      <span className={cn('flex flex-wrap items-center justify-between gap-x-3', disabled && 'text-muted')}>
        <span className="font-display font-bold">{title}</span>
        {aside && <span className="font-medium tabular-nums type-small">{aside}</span>}
      </span>
      <span className="text-muted type-small">{text}</span>
    </span>
    <Icon className={cn('mt-0.5 size-5 shrink-0', disabled ? 'text-muted' : 'text-accent-ink')} aria-hidden />
  </label>
);
