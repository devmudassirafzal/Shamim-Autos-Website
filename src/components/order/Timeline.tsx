import {
  Ban,
  Check,
  CircleCheck,
  type LucideIcon,
  PackageCheck,
  PackageOpen,
  ReceiptText,
  RotateCcw,
  Store,
  Truck,
  Wallet,
} from 'lucide-react';
import {
  type DeliveryMethod,
  formatDateTime,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  STATUS_LABEL,
  statusPath,
} from '@/lib/order-status';
import { cn } from '@/lib/utils';

const ICONS: Record<OrderStatus, LucideIcon> = {
  PENDING: ReceiptText,
  PAYMENT_VERIFIED: Wallet,
  CONFIRMED: Check,
  PACKED: PackageOpen,
  SHIPPED: Truck,
  READY_FOR_PICKUP: Store,
  DELIVERED: PackageCheck,
  CANCELLED: Ban,
  RETURNED: RotateCcw,
};

const WAITING: Partial<Record<OrderStatus, string>> = {
  PAYMENT_VERIFIED: 'We check your payment',
  CONFIRMED: 'We confirm your order',
  PACKED: 'We pack your items',
  SHIPPED: 'We hand it to the courier',
  READY_FOR_PICKUP: 'We tell you when to collect it',
  DELIVERED: 'You get your order',
};

type TimelineProps = {
  order: {
    status: OrderStatus;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    deliveryMethod: DeliveryMethod;
    history: { to: OrderStatus; createdAt: Date }[];
  };
};

/** Vertical order progress: done steps with their time, the current step glowing, the rest dimmed. */
export function Timeline({ order }: TimelineProps) {
  const doneAt = new Map(order.history.map((event) => [event.to, event.createdAt]));
  const stopped = order.status === 'CANCELLED' || order.status === 'RETURNED';
  const path = statusPath(order);
  // A stopped order shows what happened, then how it ended. Steps that will never come are left out.
  const steps = stopped
    ? [...path.filter((step) => doneAt.has(step) && step !== order.status), order.status]
    : path;
  const current = steps.indexOf(order.status);

  return (
    <ol className="grid">
      {steps.map((step, index) => {
        const done = index <= current;
        const isCurrent = index === current;
        const last = index === steps.length - 1;
        const Icon = isCurrent && step === 'DELIVERED' ? CircleCheck : ICONS[step];
        const time = doneAt.get(step);
        const note =
          step === 'PAYMENT_VERIFIED' && order.paymentStatus === 'PROOF_SUBMITTED'
            ? 'We have your screenshot and are checking it'
            : WAITING[step];
        return (
          <li
            key={step}
            aria-current={isCurrent ? 'step' : undefined}
            className="grid animate-rise-in grid-cols-[48px_minmax(0,1fr)] gap-4"
            style={{ animationDelay: `${index * 90}ms` }}
          >
            <span className="flex flex-col items-center" aria-hidden>
              <span
                className={cn(
                  'grid size-12 shrink-0 place-items-center rounded-pill border',
                  !done && 'border-line-strong text-muted',
                  done && !isCurrent && 'border-accent-ink text-accent-ink',
                  isCurrent &&
                    (stopped
                      ? 'border-danger-ink text-danger-ink'
                      : 'border-neon-deep bg-neon text-void shadow-glow-md'),
                )}
              >
                <Icon className="size-5" />
              </span>
              {!last && (
                <span className="relative min-h-8 w-0.5 grow bg-line-strong">
                  {index < current && (
                    <span
                      className="absolute inset-0 origin-top animate-grow-down bg-accent-ink"
                      style={{ animationDelay: `${150 + index * 90}ms` }}
                    />
                  )}
                </span>
              )}
            </span>
            <span className={cn('grid content-start gap-0.5 pt-2.5', !last && 'pb-6')}>
              <span className={cn('font-display font-bold', !done && 'text-muted')}>
                {STATUS_LABEL[step]}
              </span>
              <span className="text-muted type-small">
                {time ? formatDateTime(time) : done ? 'Done' : note}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
