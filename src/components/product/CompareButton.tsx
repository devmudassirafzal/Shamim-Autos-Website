'use client';

import { GitCompareArrows } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from '@/lib/toast';
import { useHydrated } from '@/hooks/use-hydrated';
import { cn } from '@/lib/utils';
import { COMPARE_LIMIT, useCompare } from '@/stores/lists';

export function CompareButton({
  productId,
  name,
  withLabel = false,
  className,
}: {
  productId: string;
  name: string;
  withLabel?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const saved = useCompare((state) => state.ids.includes(productId));
  const toggle = useCompare((state) => state.toggle);
  const active = useHydrated() && saved;

  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={withLabel ? undefined : active ? `Remove ${name} from compare` : `Compare ${name}`}
      onClick={() => {
        const result = toggle(productId);
        if (result === 'full')
          toast.error(`You can compare up to ${COMPARE_LIMIT} products`, {
            description: 'Remove one from the compare list first.',
            action: { label: 'Open compare', onClick: () => router.push('/compare') },
          });
      }}
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-pill transition-colors duration-fast type-small',
        withLabel
          ? 'px-1 font-medium hover:text-accent-ink'
          : 'size-11 justify-center border border-line-strong bg-surface/90 backdrop-blur hover:border-fg',
        active && 'text-accent-ink',
        className,
      )}
    >
      <GitCompareArrows className="size-5" aria-hidden />
      {withLabel && (active ? 'In compare list' : 'Compare')}
    </button>
  );
}
