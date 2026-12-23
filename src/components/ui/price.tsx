import { discountPercent, formatPaisa, type Paisa } from '@/lib/money';
import { cn } from '@/lib/utils';
import { Badge } from './badge';

type PriceProps = { amount: Paisa; compareAt?: Paisa | null; size?: 'md' | 'lg'; className?: string };

export function Price({ amount, compareAt, size = 'md', className }: PriceProps) {
  const discount = discountPercent(amount, compareAt);
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
      <span className={cn('tabular-nums', size === 'lg' ? 'type-h2' : 'type-h4')}>
        {discount && <span className="sr-only">Sale price </span>}
        {formatPaisa(amount)}
      </span>
      {discount && compareAt && (
        <>
          <s className="text-muted tabular-nums type-small">
            <span className="sr-only">Was </span>
            {formatPaisa(compareAt)}
          </s>
          <Badge status="sale">-{discount}%</Badge>
        </>
      )}
    </div>
  );
}
