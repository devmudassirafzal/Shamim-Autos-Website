import type { Metadata } from 'next';
import { ListSearch } from '@/components/admin/ListSearch';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { RANGE_LABEL, RANGES } from '@/lib/admin-ranges';
import { formatPaisa } from '@/lib/money';
import { STAGES, stageOf } from '@/lib/order-stages';
import { PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { hrefWith, listOrders } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Orders' };

export default async function OrdersPage({ searchParams }: PageProps<'/admin/orders'>) {
  await requireAdmin('orders', '/admin/orders');
  const params = await searchParams;
  const { rows, total, page, pages } = await listOrders(params);
  const value = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : undefined);
  const base = '/admin/orders';

  return (
    <>
      <PageHeader
        title="Orders"
        text={value('day') ? `Orders placed on ${value('day')}.` : 'Every order from the shop, newest first.'}
      />
      <Panel>
        <div className="grid gap-3">
          <ListSearch
            action={base}
            label="Search orders"
            placeholder="Order number, name or mobile"
            value={value('q')}
            keep={{ stage: value('stage'), range: value('range') }}
          />
          <FilterLinks
            label="Stage"
            items={[
              {
                href: hrefWith(base, params, { stage: undefined }),
                label: 'All stages',
                active: !value('stage'),
              },
              ...STAGES.map((stage) => ({
                href: hrefWith(base, params, { stage: stage.key }),
                label: stage.label,
                active: value('stage') === stage.key,
              })),
            ]}
          />
          <FilterLinks
            label="When"
            items={[
              {
                href: hrefWith(base, params, { range: undefined, day: undefined }),
                label: 'Any time',
                active: !value('range') && !value('day'),
              },
              ...RANGES.map((range) => ({
                href: hrefWith(base, params, { range, day: undefined }),
                label: RANGE_LABEL[range],
                active: value('range') === range,
              })),
            ]}
          />
        </div>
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
                {rows.map((order) => (
                  <tr key={order.id} className={tableClasses.row}>
                    <td>
                      <span className="font-mono">{order.number}</span>
                      <span className="block type-mono-label text-muted">
                        {formatDateTime(order.createdAt)}
                      </span>
                    </td>
                    <td>
                      {order.contactName}
                      <span className="block type-mono-label text-muted">{order.contactPhone}</span>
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
                        ) : null}
                      </span>
                    </td>
                    <td>
                      <Tag
                        tone={
                          stageOf(order.status).key === 'closed'
                            ? 'bad'
                            : stageOf(order.status).key === 'delivered'
                              ? 'good'
                              : 'info'
                        }
                      >
                        {STATUS_LABEL[order.status]}
                      </Tag>
                    </td>
                    <td className="text-right tabular-nums">{formatPaisa(order.totalPaisa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty title="No orders match" text="Try another stage or time, or clear the search." />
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
