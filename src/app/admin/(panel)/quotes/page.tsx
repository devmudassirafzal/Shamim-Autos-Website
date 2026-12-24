import type { Metadata } from 'next';
import Link from 'next/link';
import { ListSearch } from '@/components/admin/ListSearch';
import { Empty, FilterLinks, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Pagination } from '@/components/ui/pagination';
import { formatDateTime } from '@/lib/admin-format';
import { formatPaisa } from '@/lib/money';
import { formatMobile } from '@/lib/phone';
import { hrefWith } from '@/server/admin/lists';
import { QUOTE_STATUS_LABEL, QUOTE_STATUSES, quoteTone } from '@/lib/quote-status';
import { listQuotes } from '@/server/admin/quotes';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Quote requests' };

export default async function QuotesPage({ searchParams }: PageProps<'/admin/quotes'>) {
  await requireAdmin('bookings', '/admin/quotes');
  const params = await searchParams;
  const { rows, total, page, pages, counts, all } = await listQuotes(params);
  const base = '/admin/quotes';
  const status = typeof params.status === 'string' ? params.status : undefined;
  const q = typeof params.q === 'string' ? params.q : undefined;

  return (
    <>
      <PageHeader title="Quote requests" text="Turning work and decoration jobs that need a price first." />
      <Panel>
        <ListSearch
          action={base}
          label="Search quote requests"
          placeholder="Reference, name, mobile or words"
          value={q}
          keep={{ status }}
        />
        <FilterLinks
          label="Status"
          items={[
            {
              href: hrefWith(base, params, { status: undefined }),
              label: 'All',
              active: !status,
              count: all,
            },
            ...QUOTE_STATUSES.map((item) => ({
              href: hrefWith(base, params, { status: item }),
              label: QUOTE_STATUS_LABEL[item],
              active: status === item,
              count: counts[item] ?? 0,
            })),
          ]}
        />
        <p className="text-muted type-small" role="status">
          {total} request{total === 1 ? '' : 's'}
        </p>
        {rows.length ? (
          <TableWrap label="Quote requests">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Request</th>
                  <th>Customer</th>
                  <th>What they need</th>
                  <th>Price</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((quote) => (
                  <tr key={quote.id} className={tableClasses.row}>
                    <td>
                      <Link href={`/admin/quotes/${quote.id}`} className="font-mono hover:underline">
                        {quote.reference}
                      </Link>
                      <span className="block type-mono-label text-muted">
                        {formatDateTime(quote.createdAt)}
                      </span>
                    </td>
                    <td>
                      {quote.contactName}
                      <span className="block type-mono-label text-muted">
                        {formatMobile(quote.contactPhone)}
                      </span>
                    </td>
                    <td className="max-w-xs">
                      <span className="line-clamp-2">{quote.description}</span>
                      <span className="block type-mono-label text-muted">
                        {quote.service?.name ?? 'General'}
                        {quote._count.images > 0 &&
                          ` · ${quote._count.images} photo${quote._count.images === 1 ? '' : 's'}`}
                      </span>
                    </td>
                    <td className="tabular-nums">
                      {quote.quotedPaisa === null ? '—' : formatPaisa(quote.quotedPaisa)}
                    </td>
                    <td>
                      <Tag tone={quoteTone(quote.status)}>{QUOTE_STATUS_LABEL[quote.status]}</Tag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty
            title="No quote requests here"
            text="Requests sent from the turning and decoration pages show here."
          />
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
