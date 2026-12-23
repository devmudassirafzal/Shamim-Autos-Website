import { cva } from 'class-variance-authority';
import {
  CarFront,
  Check,
  CircleAlert,
  CircleSlash,
  Flame,
  Globe,
  RotateCcw,
  Sparkles,
  Tag,
} from 'lucide-react';
import { type ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const badge = cva(
  'inline-flex h-6 items-center gap-1 rounded-pill border px-2 type-mono-label whitespace-nowrap [&_svg]:size-3.5',
  {
    variants: {
      status: {
        'in-stock': 'border-line-strong text-accent-ink',
        'low-stock': 'border-control text-fg',
        'out-of-stock': 'border-line bg-hover text-muted',
        sale: 'border-transparent bg-signal-fill font-bold text-white',
        new: 'border-transparent bg-fg text-bg',
        fits: 'border-transparent bg-neon font-bold text-void',
        universal: 'border-line-strong text-accent-ink',
        check: 'border-warn-ink/50 text-warn-ink',
        used: 'border-line-strong bg-surface text-fg',
      },
    },
  },
);

const PRESETS = {
  'in-stock': { label: 'In stock', Icon: Check },
  'low-stock': { label: 'Low stock', Icon: Flame },
  'out-of-stock': { label: 'Out of stock', Icon: CircleSlash },
  sale: { label: 'Sale', Icon: Tag },
  new: { label: 'New', Icon: Sparkles },
  fits: { label: 'Fits your car', Icon: CarFront },
  universal: { label: 'Universal fit', Icon: Globe },
  check: { label: 'Check fitment', Icon: CircleAlert },
  used: { label: 'Used / recon', Icon: RotateCcw },
} as const;

export type BadgeStatus = keyof typeof PRESETS;

/** Children replace the standard wording, for example "Only 2 left" or "-20%". */
export function Badge({
  status,
  className,
  children,
  ...props
}: ComponentProps<'span'> & { status: BadgeStatus }) {
  const { label, Icon } = PRESETS[status];
  return (
    <span className={cn(badge({ status }), className)} {...props}>
      <Icon aria-hidden />
      {children ?? label}
    </span>
  );
}
