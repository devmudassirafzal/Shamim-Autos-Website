import { Download } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListSearch } from '@/components/admin/ListSearch';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { Pagination } from '@/components/ui/pagination';
import { formatDate } from '@/lib/admin-format';
import { formatPaisa } from '@/lib/money';
import { formatMobile } from '@/lib/phone';
import { CUSTOMER_SORTS, listCustomers } from '@/server/admin/customers';
import { hrefWith } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Customers' };

export default async function CustomersPage({ searchParams }: PageProps<'/admin/customers'>) {
  await requireAdmin('customers', '/admin/customers');
  const params = await searchParams;
  const { rows, total, page, pages, tags, sort } = await listCustomers(params);
  const base = '/admin/customers';
  const q = typeof params.q === 'string' ? params.q : undefined;
  const tag = typeof params.tag === 'string' ? params.tag : undefined;

  return (
    <>
      <PageHeader
        title="Customers"
        text="Everyone who ordered, booked or asked for a price, with or without an account."
        actions={
          <Button asChild size="sm" variant="secondary">
            <a href={hrefWith('/admin/customers-file', { q, tag }, {})} download>
              <Download aria-hidden className="size-4" /> Export CSV
            </a>
          </Button>
        }
      />
      <Panel>
        <ListSearch
          action={base}
          label="Search customers"
          placeholder="Name, mobile or email"
          value={q}
          keep={{ tag, sort }}
        />
        {tags.length > 0 && (
          <FilterLinks
            label="Tag"
            items={[
              { href: hrefWith(base, params, { tag: undefined }), label: 'Everyone', active: !tag },
              ...tags.map((item) => ({
                href: hrefWith(base, params, { tag: item }),
                label: item,
                active: tag === item,
              })),
            ]}
          />
        )}
        <FilterLinks
          label="Sort"
          items={Object.entries(CUSTOMER_SORTS).map(([key, label]) => ({
            href: hrefWith(base, params, { sort: key === 'newest' ? undefined : key }),
            label,
            active: sort === key,
          }))}
        />
        <p className="text-muted type-small" role="status">
          {total} customer{total === 1 ? '' : 's'}
        </p>
        {rows.length ? (
          <TableWrap label="Customers">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Customer</th>
                  <th>Orders</th>
                  <th>Spent</th>
                  <th>Last order</th>
                  <th>Tags</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((customer) => (
                  <tr key={customer.id} className={tableClasses.row}>
                    <td>
                      <Link href={`/admin/customers/${customer.id}`} className="font-medium hover:underline">
                        {customer.name}
                      </Link>
                      <span className="block type-mono-label text-muted">
                        {formatMobile(customer.phone)}
                        {customer.userId ? ' · account' : ''}
                      </span>
                    </td>
                    <td className="tabular-nums">
                      {customer.orders}
                      {customer._count.bookings > 0 && (
                        <span className="block type-mono-label text-muted">
                          {customer._count.bookings} booking{customer._count.bookings === 1 ? '' : 's'}
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums">{formatPaisa(customer.spent)}</td>
                    <td className="text-muted">
                      {customer.lastOrder ? formatDate(customer.lastOrder) : '—'}
                    </td>
                    <td>
                      <span className="flex flex-wrap gap-1">
                        {customer.isBlocked && <Tag tone="bad">Blocked</Tag>}
                        {customer.tags.map((item) => (
                          <Tag key={item}>{item}</Tag>
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty title="No customers here" text="Try another search or tag." />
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
