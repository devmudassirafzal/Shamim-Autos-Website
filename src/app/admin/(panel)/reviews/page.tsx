import type { Metadata } from 'next';
import { ListSearch } from '@/components/admin/ListSearch';
import { ReviewCard } from '@/components/admin/ReviewCard';
import { Empty, FilterLinks, PageHeader, Panel } from '@/components/admin/ui';
import { Pagination } from '@/components/ui/pagination';
import { hrefWith, PAGE_SIZE } from '@/server/admin/lists';
import { listReviews, REVIEW_TAB_LABEL, REVIEW_TABS } from '@/server/admin/reviews';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Reviews' };

export default async function ReviewsPage({ searchParams }: PageProps<'/admin/reviews'>) {
  await requireAdmin('catalogue', '/admin/reviews');
  const params = await searchParams;
  const { rows, total, page, status, q, counts } = await listReviews(params);
  const base = '/admin/reviews';
  return (
    <>
      <PageHeader
        title="Reviews"
        text="New reviews wait here until someone approves them. Only approved reviews show on the shop."
      />
      <Panel>
        <div className="grid gap-3">
          <ListSearch
            action={base}
            label="Search reviews"
            placeholder="Product, customer or words in the review"
            value={q || undefined}
            keep={{ status: status === 'PENDING' ? undefined : status }}
          />
          <FilterLinks
            label="Status"
            items={REVIEW_TABS.map((tab) => ({
              href: hrefWith(base, params, { status: tab === 'PENDING' ? undefined : tab, page: undefined }),
              label: `${REVIEW_TAB_LABEL[tab]} (${counts[tab] ?? 0})`,
              active: status === tab,
            }))}
          />
        </div>
        {rows.length ? (
          <div className="grid gap-3">
            {rows.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        ) : (
          <Empty
            title={status === 'PENDING' ? 'Nothing to check' : 'No reviews here'}
            text={
              status === 'PENDING'
                ? 'New reviews from customers will wait here.'
                : 'Try another status or clear the search.'
            }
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
