import { Download, History } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ListSearch } from '@/components/admin/ListSearch';
import { StockEditor } from '@/components/admin/StockEditor';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { inventoryFilters, listInventory } from '@/server/admin/inventory';
import { hrefWith, PAGE_SIZE } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Inventory' };

export default async function InventoryPage({ searchParams }: PageProps<'/admin/inventory'>) {
  await requireAdmin('catalogue', '/admin/inventory');
  const params = await searchParams;
  const filters = inventoryFilters(params);
  const { rows, total, low, out } = await listInventory(filters);
  const base = '/admin/inventory';
  const pages = Math.ceil(total / PAGE_SIZE);
  const exportHref = `/admin/inventory-file?show=${filters.show}${filters.q ? `&q=${encodeURIComponent(filters.q)}` : ''}`;

  return (
    <>
      <PageHeader
        title="Inventory"
        text="Stock of every option. Each change is saved with who made it and why."
        actions={
          <>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/inventory/history">
                <History aria-hidden className="size-4" /> History
              </Link>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <a href={exportHref} download>
                <Download aria-hidden className="size-4" /> Export CSV
              </a>
            </Button>
          </>
        }
      />
      <Panel>
        <div className="grid gap-3">
          <ListSearch
            action={base}
            label="Search stock"
            placeholder="Product, SKU or part number"
            value={filters.q || undefined}
            keep={{ show: filters.show === 'all' ? undefined : filters.show }}
          />
          <FilterLinks
            label="Show"
            items={[
              {
                href: hrefWith(base, params, { show: undefined, page: undefined }),
                label: 'Everything',
                active: filters.show === 'all',
              },
              {
                href: hrefWith(base, params, { show: 'low', page: undefined }),
                label: `Low or out (${low + out})`,
                active: filters.show === 'low',
              },
              {
                href: hrefWith(base, params, { show: 'out', page: undefined }),
                label: `Out of stock (${out})`,
                active: filters.show === 'out',
              },
            ]}
          />
        </div>
        <p className="text-muted type-small" role="status">
          {total} option{total === 1 ? '' : 's'}
        </p>
        {rows.length ? (
          <TableWrap label="Stock">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th className="text-right">In stock</th>
                  <th className="text-right">Warn at</th>
                  <th>Last change</th>
                  <th>
                    <span className="sr-only">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const label =
                    row.name === 'Standard' ? row.product.name : `${row.product.name} · ${row.name}`;
                  const image = row.product.images[0]?.url;
                  return (
                    <tr key={row.id} className={tableClasses.row}>
                      <td>
                        <span className="flex items-center gap-3">
                          <span className="relative size-10 shrink-0 overflow-hidden rounded-control bg-raised">
                            {image && (
                              <Image
                                src={image}
                                alt=""
                                fill
                                sizes="40px"
                                className="max-w-none object-cover"
                              />
                            )}
                          </span>
                          <span className="min-w-0">
                            <Link
                              href={`/admin/products/${row.product.id}`}
                              className="hover:text-accent-ink"
                            >
                              {row.product.name}
                            </Link>
                            {row.name !== 'Standard' && (
                              <span className="block text-muted type-small">{row.name}</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="font-mono whitespace-nowrap">{row.sku}</td>
                      <td className="text-right tabular-nums">
                        {row.stock <= 0 ? (
                          <Tag tone="bad">Out · {row.stock}</Tag>
                        ) : row.stock <= row.lowStockAt ? (
                          <Tag tone="warn">Low · {row.stock}</Tag>
                        ) : (
                          row.stock
                        )}
                      </td>
                      <td className="text-right text-muted tabular-nums">{row.lowStockAt}</td>
                      <td className="whitespace-nowrap text-muted type-small">
                        {row.stockMovements[0] ? (
                          <Link href={`/admin/inventory/history?variant=${row.id}`} className="hover:text-fg">
                            {formatDateTime(row.stockMovements[0].createdAt)}
                          </Link>
                        ) : (
                          'Never'
                        )}
                      </td>
                      <td className="text-right">
                        <StockEditor
                          variantId={row.id}
                          stock={row.stock}
                          lowStockAt={row.lowStockAt}
                          label={label}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty
            title={filters.show === 'all' ? 'Nothing matches' : 'All stocked up'}
            text={
              filters.show === 'all' ? 'Try another search.' : 'No option is at or below its warning level.'
            }
          />
        )}
        {pages > 1 && (
          <Pagination
            page={filters.page}
            total={pages}
            hrefFor={(to) => hrefWith(base, params, { page: String(to) })}
          />
        )}
      </Panel>
    </>
  );
}
