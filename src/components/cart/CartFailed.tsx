import { Button } from '@/components/ui/button';

export const CartFailed = ({ onRetry }: { onRetry: () => void }) => (
  <div role="alert" className="grid justify-items-start gap-3 rounded-card border border-line bg-surface p-4">
    <p className="text-danger-ink type-body">
      We couldn’t load your cart. Check your connection and try again.
    </p>
    <Button size="sm" variant="secondary" onClick={onRetry}>
      Try again
    </Button>
  </div>
);
