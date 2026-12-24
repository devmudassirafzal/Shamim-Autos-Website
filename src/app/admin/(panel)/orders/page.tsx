import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { controlClasses } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { formatPaisa } from '@/lib/money';
import { stageOf } from '@/lib/order-stages';
import { PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { cn } from '@/lib/utils';
import { hrefWith } from '@/server/admin/lists';
import { listAdminOrders, ORDER_STATUSES, PAYMENT_METHODS } from '@/server/admin/orders';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Orders' };

const selectClasses = cn(controlClasses, 'h-11 px-3 type-small');

export default async function OrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
  await requireAdmin('orders', '/admin/orders');
  const params = await searchParams;
  const { rows, total, page, pages, counts, all, cities } = await listAdminOrders(params);
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : undefined);
  const base = '/admin/orders';
  const filtered = ['q', 'from', 'to', 'method', 'city', 'range', 'day', 'stage', 'payment'].some(value);

  return (
    <>
      <PageHeader title="Orders" text="Every order from the shop, newest first." />
      <Panel>
        <FilterLinks
          label="Status"
          items={[
            {
              href: hrefWith(base, params, { status: undefined, stage: undefined }),
              label: 'All',
              active: !value('status') && !value('stage'),
              count: all,
            },
            ...ORDER_STATUSES.map((status) => ({
              href: hrefWith(base, params, { status, stage: undefined }),
              label: STATUS_LABEL[status],
              active: value('status') === status,
              count: counts[status] ?? 0,
            })),
          ]}
        />
        <form
          action={base}
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto] lg:items-end"
        >
          {value('status') && <input type="hidden" name="status" value={value('status')} />}
          <label className="grid gap-1 type-small">
            <span className="text-muted">Search</span>
            <input
              type="search"
              name="q"
              defaultValue={value('q')}
              placeholder="Order number, name or mobile"
              className={selectClasses}
            />
          </label>
          <label className="grid gap-1 type-small">
            <span className="text-muted">From</span>
            <input type="date" name="from" defaultValue={value('from')} className={selectClasses} />
          </label>
          <label className="grid gap-1 type-small">
            <span className="text-muted">To</span>
            <input type="date" name="to" defaultValue={value('to')} className={selectClasses} />
          </label>
          <label className="grid gap-1 type-small">
            <span className="text-muted">Payment</span>
            <select name="method" defaultValue={value('method') ?? ''} className={selectClasses}>
              <option value="">Any way to pay</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_LABEL[method]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 type-small">
            <span className="text-muted">City</span>
            <select name="city" defaultValue={value('city') ?? ''} className={selectClasses}>
              <option value="">Any city</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2">
            <Button type="submit" size="sm" className="h-11">
              Filter
            </Button>
            {filtered && (
              <Button asChild variant="ghost" size="sm" className="h-11">
                <Link href={value('status') ? `${base}?status=${value('status')}` : base}>Clear</Link>
              </Button>
            )}
          </div>
        </form>
        <p className="text-muted type-small" role="status">
          {total} order{total === 1 ? '' : 's'}
        </p>
        {rows.length ? (
          <TableWrap label="Orders">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => {
                  const stage = stageOf(order.status).key;
                  return (
                    <tr key={order.id} className={tableClasses.row}>
                      <td>
                        <Link
                          href={`/admin/orders/${order.id}`}
                          className="font-mono font-bold text-accent-ink hover:underline"
                        >
                          {order.number}
                        </Link>
                        <span className="block type-mono-label text-muted">
                          {formatDateTime(order.createdAt)}
                        </span>
                      </td>
                      <td>
                        {order.contactName}
                        <span className="block type-mono-label text-muted">
                          {order.contactPhone}
                          {order.city && ` · ${order.city}`}
                        </span>
                      </td>
                      <td className="tabular-nums">
                        {order._count.items}
                        <span className="block type-mono-label text-muted">
                          {order.deliveryMethod === 'PICKUP' ? 'Pickup' : 'Courier'}
                        </span>
                      </td>
                      <td>
                        {PAYMENT_LABEL[order.paymentMethod]}
                        <span className="block">
                          {order.paymentStatus === 'PROOF_SUBMITTED' ? (
                            <Tag tone="warn">To check</Tag>
                          ) : order.paymentStatus === 'PAID' ? (
                            <Tag tone="good">Paid</Tag>
                          ) : order.paymentStatus === 'REJECTED' ? (
                            <Tag tone="bad">Rejected</Tag>
                          ) : order.paymentStatus === 'REFUNDED' ? (
                            <Tag>Refunded</Tag>
                          ) : null}
                        </span>
                      </td>
                      <td>
                        <Tag tone={stage === 'closed' ? 'bad' : stage === 'delivered' ? 'good' : 'info'}>
                          {STATUS_LABEL[order.status]}
                        </Tag>
                      </td>
                      <td className="text-right tabular-nums">{formatPaisa(order.totalPaisa)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty title="No orders match" text="Try another status or dates, or clear the filters." />
        )}
        {pages > 1 && (
          <Pagination
            page={page}
            total={pages}
            hrefFor={(to) => hrefWith(base, params, { page: String(to) })}
          />
        )}
      </Panel>
    </>
  );
}
