import { ChevronRight, Package } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ListEmpty } from '@/components/lists/ListStates';
import { formatPaisa } from '@/lib/money';
import { formatDate, isManualPayment, STATUS_LABEL } from '@/lib/order-status';
import type { OrderListItem } from '@/server/order-view';

export function OrderList({ orders }: { orders: OrderListItem[] }) {
  if (!orders.length)
    return (
      <ListEmpty
        Icon={Package}
        title="No orders yet"
        text="Your orders show up here, with their progress and invoices."
      />
    );
  return (
    <ul className="grid gap-3">
      {orders.map((order) => {
        const [first] = order.items;
        const more = order.items.length - 1;
        const needsPayment =
          order.status === 'PENDING' &&
          isManualPayment(order.paymentMethod) &&
          (order.paymentStatus === 'UNPAID' || order.paymentStatus === 'REJECTED');
        return (
          <li key={order.number}>
            <Link
              href={`/account/orders/${order.number}`}
              prefetch={false}
              className="flex items-center gap-4 rounded-card border border-line bg-surface p-4 transition-colors hover:border-accent-ink"
            >
              <span className="relative size-16 shrink-0 overflow-hidden rounded-control bg-carbon">
                {first?.imageUrl && (
                  <Image src={first.imageUrl} alt="" fill sizes="64px" className="object-cover" />
                )}
              </span>
              <span className="grid min-w-0 grow gap-0.5">
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-mono font-bold">{order.number}</span>
                  <span className="font-medium tabular-nums">{formatPaisa(order.totalPaisa)}</span>
                </span>
                <span className="truncate text-muted type-small">
                  {first?.name}
                  {more > 0 && ` and ${more} more`}
                </span>
                <span className="type-small">
                  <span className={needsPayment ? 'text-warn-ink' : 'text-accent-ink'}>
                    {needsPayment ? 'Waiting for your payment' : STATUS_LABEL[order.status]}
                  </span>
                  <span className="text-muted"> · {formatDate(order.createdAt)}</span>
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
