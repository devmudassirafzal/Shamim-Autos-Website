import type { Metadata } from 'next';
import Link from 'next/link';
import { PromoList, TestimonialList } from '@/components/admin/content/ContentLists';
import { HomeEditor } from '@/components/admin/content/HomeEditor';
import { PageHeader, Panel } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { formatDate, toPakistanInput } from '@/lib/admin-format';
import type { PromoData } from '@/lib/content';
import { listPromos, listTestimonials } from '@/server/admin/content';
import { categoryOptions } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';
import { getHomeContent } from '@/server/content';

export const metadata: Metadata = { title: 'Home page' };

export default async function HomeContentPage() {
  await requireAdmin('content', '/admin/content/home');
  const [home, promos, testimonials, categories] = await Promise.all([
    getHomeContent(),
    listPromos(),
    listTestimonials(),
    categoryOptions(),
  ]);
  const now = new Date();

  return (
    <>
      <PageHeader
        back={{ href: '/admin/content', label: 'Content' }}
        title="Home page"
        actions={
          <Button asChild size="sm" variant="secondary">
            <Link href="/" target="_blank" prefetch={false}>
              View the home page
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel>
          <HomeEditor initial={home} categories={categories} />
        </Panel>
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Promo banners">
            <p className="text-muted type-small">
              A strip at the top of the home page. They start and stop on their dates.
            </p>
            <PromoList
              promos={promos.map((promo) => {
                const data = promo.data as PromoData;
                const early = promo.startsAt && promo.startsAt > now;
                const over = promo.endsAt && promo.endsAt <= now;
                const live = promo.isPublished && !early && !over;
                return {
                  id: promo.id,
                  title: promo.title ?? '',
                  text: data.text,
                  linkLabel: data.linkLabel,
                  linkHref: data.linkHref,
                  startsAt: toPakistanInput(promo.startsAt),
                  endsAt: toPakistanInput(promo.endsAt),
                  isPublished: promo.isPublished,
                  sortOrder: promo.sortOrder,
                  live,
                  state: !promo.isPublished
                    ? 'Off'
                    : over
                      ? 'Ended'
                      : early
                        ? `Starts ${formatDate(promo.startsAt!)}`
                        : promo.endsAt
                          ? `Until ${formatDate(promo.endsAt)}`
                          : 'Running',
                };
              })}
            />
          </Panel>
          <Panel title="Testimonials">
            <TestimonialList items={testimonials} />
          </Panel>
        </div>
      </div>
    </>
  );
}
