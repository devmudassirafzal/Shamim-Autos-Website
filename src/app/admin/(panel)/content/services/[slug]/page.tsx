import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FaqList } from '@/components/admin/content/ContentLists';
import { OfferingList, PackageList, ServiceForm } from '@/components/admin/content/LookbookAndServices';
import { PageHeader, Panel } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { serviceTopic } from '@/lib/content';
import { rupeesInput } from '@/lib/money';
import { getServiceAdmin, listFaqs } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Service' };

export default async function ServiceContentPage({ params }: PageProps<'/admin/content/services/[slug]'>) {
  const { slug } = await params;
  await requireAdmin('content', `/admin/content/services/${slug}`);
  const service = await getServiceAdmin(slug);
  if (!service) notFound();
  const faqs = await listFaqs(serviceTopic(slug));

  return (
    <>
      <PageHeader
        back={{ href: '/admin/content/services', label: 'Services' }}
        title={service.name}
        actions={
          <Button asChild size="sm" variant="secondary">
            <Link href={`/services/${slug}`} target="_blank" prefetch={false}>
              View the page
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-2">
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Basics">
            <ServiceForm
              serviceId={service.id}
              initial={{
                name: service.name,
                summary: service.summary ?? '',
                imageUrl: service.imageUrl ?? '',
                videoUrl: service.videoUrl ?? '',
                fromPrice: rupeesInput(service.fromPricePaisa),
                durationMinutes: String(service.durationMinutes),
                isActive: service.isActive,
              }}
            />
          </Panel>
          <Panel title="Job types">
            <OfferingList serviceId={service.id} items={service.offerings} />
          </Panel>
        </div>
        <div className="grid content-start gap-4 lg:gap-6">
          <Panel title="Packages and prices">
            <PackageList serviceId={service.id} items={service.packages} oil={slug === 'oil-change'} />
          </Panel>
          <Panel title="Questions & answers">
            <FaqList topic={serviceTopic(slug)} items={faqs} />
          </Panel>
        </div>
      </div>
    </>
  );
}
