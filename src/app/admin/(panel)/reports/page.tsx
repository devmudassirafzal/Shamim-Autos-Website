import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ReportChart } from '@/components/admin/LazyCharts';
import { Empty, FilterLinks, PageHeader, Panel, Stat, TableWrap, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { controlClasses, Field, Input } from '@/components/ui/field';
import { formatPaisa } from '@/lib/money';
import { PAYMENT_LABEL } from '@/lib/order-status';
import { GROUP_LABEL, GROUPS, PRESETS, reportRange } from '@/lib/report-range';
import { addDays, pakistanDay } from '@/lib/slots';
import { cn } from '@/lib/utils';
import type { PaymentMethod } from '@/generated/prisma/client';
import { reportData } from '@/server/admin/reports';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Reports' };

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
const money = (value: number | null) => (value === null ? '–' : formatPaisa(value));

/** A thin bar showing a row's share of the largest row, in one colour. */
const Meter = ({ value, max }: { value: number; max: number }) => (
  <span aria-hidden className="block h-1.5 w-full min-w-16 overflow-hidden rounded-pill bg-raised">
    <span
      className="block h-full rounded-pill bg-neon"
      style={{ width: `${max ? (value / max) * 100 : 0}%` }}
    />
  </span>
);

export default async function ReportsPage({ searchParams }: PageProps<'/admin/reports'>) {
  await requireAdmin('money', '/admin/reports');
  const params = await searchParams;
  const { from, to, group, days } = reportRange(params);
  const data = await reportData(from, to, group);
  const { totals } = data;
  const query = `from=${from}&to=${to}&group=${group}`;
  const file = (report: string) => `/admin/reports-file?report=${report}&${query}`;
  const today = pakistanDay(new Date());
  const topCategory = Math.max(0, ...data.categories.map((row) => row.sales));
  const topPayment = Math.max(0, ...data.payments.map((row) => row.sales));

  const csv = (report: string, label: string) => (
    <Button asChild size="sm" variant="ghost">
      <a href={file(report)} download>
        <Download aria-hidden /> {label}
      </a>
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Reports"
        text="Sales are orders that were not cancelled or returned, on the day they were placed."
      />

      <Panel>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <Field label="From" htmlFor="report-from" className="w-40">
            <Input
              id="report-from"
              type="date"
              name="from"
              defaultValue={from}
              max={today}
              className="h-10"
            />
          </Field>
          <Field label="To" htmlFor="report-to" className="w-40">
            <Input id="report-to" type="date" name="to" defaultValue={to} max={today} className="h-10" />
          </Field>
          <Field label="Show" htmlFor="report-group" className="w-36">
            <select
              id="report-group"
              name="group"
              defaultValue={group}
              className={cn(controlClasses, 'h-10 px-3 type-small')}
            >
              {GROUPS.map((item) => (
                <option key={item} value={item}>
                  {GROUP_LABEL[item]}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit" size="sm" variant="secondary">
            Show report
          </Button>
        </form>
        <FilterLinks
          label="Quick ranges"
          items={PRESETS.map((preset) => {
            const start = addDays(today, -(preset.days - 1));
            return {
              href: `/admin/reports?from=${start}&to=${today}`,
              label: preset.label,
              active: from === start && to === today && days === preset.days,
            };
          })}
        />
      </Panel>

      <section aria-label="Totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Sales"
          value={formatPaisa(totals.sales)}
          note={`${totals.orders} order${totals.orders === 1 ? '' : 's'}`}
        />
        <Stat label="Average order" value={totals.orders ? formatPaisa(totals.average) : '–'} />
        <Stat
          label="Profit on items"
          value={totals.costedShare ? formatPaisa(totals.profit) : '–'}
          note={
            !totals.itemSales
              ? undefined
              : totals.costedShare
                ? `Counts ${percent(totals.costedShare * totals.itemSales, totals.itemSales)} of item sales: those with a cost price`
                : 'No cost prices entered yet'
          }
        />
        <Stat
          label="Items sold"
          value={totals.units.toLocaleString('en-PK')}
          note={`Discounts ${formatPaisa(totals.discount)}`}
        />
      </section>

      <Panel title={`Sales ${GROUP_LABEL[group].toLowerCase()}`} action={csv('sales', 'CSV')}>
        {totals.orders ? (
          <ReportChart series={data.periods} group={group} />
        ) : (
          <Empty title="No sales in these dates" text="Choose a longer range." />
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <Panel title="By category" action={csv('categories', 'CSV')}>
          {data.categories.length ? (
            <TableWrap label="Sales by category">
              <table className={tableClasses.table}>
                <thead className={tableClasses.head}>
                  <tr>
                    <th>Category</th>
                    <th className="text-right">Items</th>
                    <th className="text-right">Sales</th>
                    <th className="w-24">
                      <span className="sr-only">Share</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.categories.map((row) => (
                    <tr key={row.name} className={tableClasses.row}>
                      <td>{row.name}</td>
                      <td className="text-right tabular-nums">{row.units}</td>
                      <td className="text-right tabular-nums">{formatPaisa(row.sales)}</td>
                      <td>
                        <Meter value={row.sales} max={topCategory} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : (
            <p className="text-muted type-small">Nothing sold in these dates.</p>
          )}
        </Panel>

        <Panel title="By payment method" action={csv('payments', 'CSV')}>
          {data.payments.length ? (
            <TableWrap label="Sales by payment method">
              <table className={tableClasses.table}>
                <thead className={tableClasses.head}>
                  <tr>
                    <th>Method</th>
                    <th className="text-right">Orders</th>
                    <th className="text-right">Sales</th>
                    <th className="w-24">
                      <span className="sr-only">Share</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((row) => (
                    <tr key={row.method} className={tableClasses.row}>
                      <td>{PAYMENT_LABEL[row.method as PaymentMethod] ?? row.method}</td>
                      <td className="text-right tabular-nums">{row.orders}</td>
                      <td className="text-right tabular-nums">{formatPaisa(row.sales)}</td>
                      <td>
                        <Meter value={row.sales} max={topPayment} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          ) : (
            <p className="text-muted type-small">Nothing sold in these dates.</p>
          )}
        </Panel>
      </div>

      <Panel title="Top products" action={csv('products', 'CSV')}>
        {data.products.length ? (
          <TableWrap label="Top products">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Product</th>
                  <th className="text-right">Sold</th>
                  <th className="text-right">Sales</th>
                  <th className="text-right">Profit</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((row) => (
                  <tr key={row.sku} className={tableClasses.row}>
                    <td>
                      {row.name}
                      <span className="block font-mono type-mono-label text-muted">{row.sku}</span>
                    </td>
                    <td className="text-right tabular-nums">{row.units}</td>
                    <td className="text-right tabular-nums">{formatPaisa(row.sales)}</td>
                    <td className="text-right tabular-nums">{money(row.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <p className="text-muted type-small">Nothing sold in these dates.</p>
        )}
        <p className="text-muted type-small">
          Profit is the price minus the cost price entered on the product. “–” means no cost price was
          entered.{' '}
          <Link href="/admin/products" className="text-accent-ink underline">
            Add cost prices
          </Link>
        </p>
      </Panel>

      <Panel title="Bookings by service" action={csv('bookings', 'CSV')}>
        {data.services.length ? (
          <TableWrap label="Bookings by service">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Service</th>
                  <th className="text-right">Booked</th>
                  <th className="text-right">Completed</th>
                  <th className="text-right">No-shows</th>
                  <th className="text-right">Cancelled</th>
                </tr>
              </thead>
              <tbody>
                {data.services.map((row) => (
                  <tr key={row.service} className={tableClasses.row}>
                    <td>{row.service}</td>
                    <td className="text-right tabular-nums">{row.bookings}</td>
                    <td className="text-right tabular-nums">{row.completed}</td>
                    <td className="text-right tabular-nums">{row.noShows}</td>
                    <td className="text-right tabular-nums">{row.cancelled}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <p className="text-muted type-small">No bookings in these dates.</p>
        )}
      </Panel>
    </>
  );
}
