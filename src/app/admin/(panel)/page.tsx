import type { Metadata } from 'next';
import Link from 'next/link';
import { Kpi } from '@/components/admin/Kpi';
import { SalesChart, StatusDonut } from '@/components/admin/LazyCharts';
import { Empty, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { ACTION_LABEL, ENTITY_LABEL } from '@/lib/activity';
import { formatCount, formatDateTime, timeAgo } from '@/lib/admin-format';
import { can } from '@/lib/admin-roles';
import { formatPaisa } from '@/lib/money';
import { STAGES, stageOf } from '@/lib/order-stages';
import { PAYMENT_LABEL, STATUS_LABEL } from '@/lib/order-status';
import { dashboardData } from '@/server/admin/dashboard';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Dashboard' };

const greeting = () => {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Karachi' }).format(
      new Date(),
    ),
  );
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};

export default async function DashboardPage() {
  const admin = await requireAdmin('dashboard', '/admin');
  const data = await dashboardData();
  const { kpis } = data;
  const money = can(admin.role, 'money');
  const catalogue = can(admin.role, 'catalogue');
  const stages = STAGES.map((stage) => ({
    label: stage.label,
    colour: stage.colour,
    href: `/admin/orders?stage=${stage.key}&range=30d`,
    count: data.statuses
      .filter((item) => (stage.statuses as readonly string[]).includes(item.status))
      .reduce((total, item) => total + item.count, 0),
  }));
  const totalOrders = stages.reduce((total, stage) => total + stage.count, 0);

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${admin.name.split(' ')[0]}`}
        text="Here is how the shop is doing today."
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        <Kpi
          label="Orders today"
          value={formatCount(kpis.ordersToday.value)}
          href="/admin/orders?range=today"
          trend={kpis.ordersToday.trend}
        />
        {money && (
          <>
            <Kpi
              label="Sales today"
              value={formatPaisa(kpis.salesToday.value)}
              href="/admin/orders?range=today"
              trend={kpis.salesToday.trend}
            />
            <Kpi
              label="Sales, last 7 days"
              value={formatPaisa(kpis.salesWeek.value)}
              href="/admin/orders?range=week"
              trend={kpis.salesWeek.trend}
            />
            <Kpi
              label="Sales this month"
              value={formatPaisa(kpis.salesMonth.value)}
              href="/admin/orders?range=month"
              trend={kpis.salesMonth.trend}
            />
          </>
        )}
        <Kpi
          label="Payments to check"
          value={formatCount(kpis.paymentsToCheck)}
          href="/admin/payments"
          note={kpis.paymentsToCheck ? 'Screenshots waiting' : 'Nothing waiting'}
          alert={kpis.paymentsToCheck > 0}
        />
        <Kpi
          label="Bookings today"
          value={formatCount(kpis.bookingsToday.value)}
          href="/admin/bookings?range=today"
          trend={kpis.bookingsToday.trend}
        />
        {catalogue && (
          <Kpi
            label="Low on stock"
            value={formatCount(kpis.lowStock)}
            href="/admin/inventory?show=low"
            note={kpis.lowStock ? 'At or under their limit' : 'All stocked'}
            alert={kpis.lowStock > 0}
          />
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-[2fr_1fr]">
        {money && (
          <Panel
            title="Sales, last 30 days"
            action={<span className="type-mono-label text-muted">Tap a day for its orders</span>}
          >
            <SalesChart series={data.series} />
            <details className="type-small">
              <summary className="cursor-pointer text-muted">Show as a table</summary>
              <TableWrap label="Sales per day">
                <table className={tableClasses.table}>
                  <thead className={tableClasses.head}>
                    <tr>
                      <th>Day</th>
                      <th className="text-right">Orders</th>
                      <th className="text-right">Sales</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.series].reverse().map((point) => (
                      <tr key={point.day} className={tableClasses.row}>
                        <td>
                          <Link href={`/admin/orders?day=${point.day}`} className="hover:text-neon">
                            {point.day}
                          </Link>
                        </td>
                        <td className="text-right tabular-nums">{point.orders}</td>
                        <td className="text-right tabular-nums">{formatPaisa(point.sales)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableWrap>
            </details>
          </Panel>
        )}
        <Panel
          title="Orders by stage"
          action={<span className="type-mono-label text-muted">Last 30 days</span>}
        >
          {totalOrders ? (
            <div className="flex flex-wrap items-center gap-6 xl:flex-col xl:items-stretch">
              <StatusDonut stages={stages} />
              <ul className="grid flex-1 gap-1">
                {stages.map((stage) => (
                  <li key={stage.label}>
                    <Link
                      href={stage.href}
                      className="flex items-center gap-3 rounded-control px-2 py-1.5 type-small hover:bg-hover"
                    >
                      <span
                        aria-hidden
                        className="size-3 shrink-0 rounded-sm"
                        style={{ background: stage.colour }}
                      />
                      <span className="flex-1">{stage.label}</span>
                      <span className="tabular-nums">{stage.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty title="No orders in the last 30 days" />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-[2fr_1fr]">
        <Panel
          title="Recent orders"
          action={
            <Link href="/admin/orders" className="text-accent-ink type-small">
              All orders
            </Link>
          }
        >
          {data.recentOrders.length ? (
            <TableWrap label="Recent orders">
              <table className={tableClasses.table}>
                <thead className={tableClasses.head}>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentOrders.map((order) => (
                    <tr key={order.id} className={tableClasses.row}>
                      <td>
                        <Link href={`/admin/orders?q=${order.number}`} className="font-mono hover:text-neon">
                          {order.number}
                        </Link>
                        <span className="block type-mono-label text-muted">{timeAgo(order.createdAt)}</span>
                      </td>
                      <td>{order.contactName}</td>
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
                      <td className="text-muted">
                        {PAYMENT_LABEL[order.paymentMethod]}
                        {order.paymentStatus === 'PROOF_SUBMITTED' && (
                          <span className="block">
                            <Tag tone="warn">To check</Tag>
                          </span>
                        )}
                      </td>
                      <td className="text-right tabular-nums">{formatPaisa(order.totalPaisa)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : (
            <Empty title="No orders yet" text="Orders from the shop show here as they come in." />
          )}
        </Panel>

        <Panel
          title="Coming bookings"
          action={
            <Link href="/admin/bookings" className="text-accent-ink type-small">
              All bookings
            </Link>
          }
        >
          {data.upcoming.length ? (
            <ul className="grid gap-2">
              {data.upcoming.map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/admin/bookings?q=${booking.reference}`}
                    className="grid gap-0.5 rounded-control p-2 hover:bg-hover"
                  >
                    <span className="font-medium type-small">
                      {booking.service.name} · {booking.contactName}
                    </span>
                    <span className="type-mono-label text-muted">
                      {formatDateTime(booking.startsAt)} · {booking.reference}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No bookings coming up" />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-2">
        {catalogue && (
          <Panel
            title="Best sellers"
            action={<span className="type-mono-label text-muted">Last 30 days</span>}
          >
            {data.topProducts.length ? (
              <ol className="grid grid-cols-[minmax(0,1fr)] gap-1">
                {data.topProducts.map((product, index) => {
                  const body = (
                    <>
                      <span className="w-5 type-mono-label text-muted">{index + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{product.name}</span>
                      <span className="tabular-nums">{product.quantity} sold</span>
                      {money && (
                        <span className="w-24 text-right text-muted tabular-nums">
                          {formatPaisa(product.sales)}
                        </span>
                      )}
                    </>
                  );
                  return (
                    <li key={product.id ?? product.name}>
                      {product.id ? (
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="flex items-center gap-3 rounded-control p-2 type-small hover:bg-hover"
                        >
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 p-2 type-small">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Empty title="Nothing sold in the last 30 days" />
            )}
          </Panel>
        )}
        {can(admin.role, 'activity') && (
          <Panel
            title="Activity"
            action={
              <Link href="/admin/activity" className="text-accent-ink type-small">
                Full log
              </Link>
            }
          >
            {data.activity.length ? (
              <ul className="grid gap-2">
                {data.activity.map((entry) => (
                  <li key={entry.id} className="grid gap-0.5 px-2 type-small">
                    <span>
                      <span className="font-medium">{entry.user?.name ?? 'Someone'}</span>{' '}
                      {(ACTION_LABEL[entry.action] ?? entry.action).toLowerCase()}{' '}
                      {ENTITY_LABEL[entry.entity] ?? entry.entity}
                      {typeof (entry.after as { name?: unknown } | null)?.name === 'string' && (
                        <span className="text-muted"> “{(entry.after as { name: string }).name}”</span>
                      )}
                    </span>
                    <span className="type-mono-label text-muted">{timeAgo(entry.createdAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nothing changed yet" />
            )}
          </Panel>
        )}
      </div>
    </>
  );
}
