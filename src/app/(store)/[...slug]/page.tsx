import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarLine } from '@/components/brand/CarLine';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { PLANNED_PAGES } from '@/config/navigation';
import { whatsappLink } from '@/config/site';

// Temporary home for every linked page that is not built yet. Real pages replace it route by route.
type Props = { params: Promise<{ slug: string[] }> };

const titleFor = async (params: Props['params']) => PLANNED_PAGES.get(`/${(await params).slug.join('/')}`);

export const generateStaticParams = () =>
  [...PLANNED_PAGES.keys()].map((path) => ({ slug: path.slice(1).split('/') }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await titleFor(params)) ?? 'Page not found', robots: { index: false } };
}

export default async function PlannedPage({ params }: Props) {
  const title = await titleFor(params);
  if (!title) notFound();

  return (
    <div className="container-page py-section">
      <section className="relative isolate grid gap-8 overflow-hidden rounded-card border border-line bg-surface texture-carbon p-6 sm:p-12">
        <SpeedLines />
        <SectionHeading
          as="h1"
          eyebrow="Coming in a later phase"
          title={title}
          description="We are still building this page. Until it is ready, message us on WhatsApp and we will help you directly."
        />
        <div className="flex flex-wrap gap-3">
          <WhatsAppButton href={whatsappLink(`Hi Shamim Autos, I need help with ${title}.`)}>
            Ask on WhatsApp
          </WhatsAppButton>
          <Button asChild variant="secondary">
            <Link href="/">Go to home</Link>
          </Button>
        </div>
        <CarLine className="w-full text-fg opacity-30" stroke="currentColor" strokeWidth={1.5} />
      </section>
    </div>
  );
}
