import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageHeader, Panel, TableWrap, tableClasses } from '@/components/admin/ui';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { cn } from '@/lib/utils';
import { movements, REASON_LABELS } from '@/server/admin/inventory';
import { hrefWith, PAGE_SIZE } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Stock history' };

export default async function StockHistoryPage({ searchParams }: PageProps<'/admin/inventory/history'>) {
  await requireAdmin('catalogue', '/admin/inventory/history');
  const params = await searchParams;
  const variantId = typeof params.variant === 'string' ? params.variant.slice(0, 40) : undefined;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  const { rows, total } = await movements({ variantId, page });
  const only = variantId ? rows[0]?.variant : undefined;
  const base = '/admin/inventory/history';

  return (
    <>
      <PageHeader
        title="Stock history"
        back={{ href: '/admin/inventory', label: 'Inventory' }}
        text={
          only
            ? `Every change to ${only.product.name} (${only.sku}). In stock now: ${only.stock}.`
            : 'Every change to stock: orders, cancellations and changes made by staff.'
        }
      />
      <Panel>
        {variantId && (
          <Link href={base} className="justify-self-start text-accent-ink type-small">
            Show every product
          </Link>
        )}
        {rows.length ? (
          <TableWrap label="Stock changes">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>When</th>
                  <th>Product</th>
                  <th className="text-right">Change</th>
                  <th>Why</th>
                  <th>Who</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className={tableClasses.row}>
                    <td className="whitespace-nowrap">{formatDateTime(row.createdAt)}</td>
                    <td>
                      <Link
                        href={hrefWith(base, {}, { variant: row.variant.id })}
                        className="hover:text-accent-ink"
                      >
                        {row.variant.product.name}
                      </Link>
                      <span className="block font-mono type-mono-label text-muted">{row.variant.sku}</span>
                    </td>
                    <td
                      className={cn(
                        'text-right font-medium tabular-nums',
                        row.change > 0 ? 'text-accent-ink' : 'text-danger-ink',
                      )}
                    >
                      {row.change > 0 ? '+' : '−'}
                      {Math.abs(row.change)}
                    </td>
                    <td>
                      {REASON_LABELS[row.reason]}
                      {row.order && (
                        <span className="block font-mono type-mono-label text-muted">{row.order.number}</span>
                      )}
                      {row.note && <span className="block text-muted type-small">{row.note}</span>}
                    </td>
                    <td>{row.user?.name ?? row.user?.email ?? (row.order ? 'Customer order' : 'System')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty
            title="No stock changes yet"
            text="Changes appear here when orders come in or staff change stock."
          />
        )}
        {total > PAGE_SIZE && (
          <Pagination
            page={page}
            total={Math.ceil(total / PAGE_SIZE)}
            hrefFor={(to) => hrefWith(base, params, { page: String(to) })}
          />
        )}
      </Panel>
    </>
  );
}
