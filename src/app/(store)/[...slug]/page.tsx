import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlannedNotice } from '@/components/content/PlannedNotice';
import { PLANNED_PAGES } from '@/config/navigation';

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
    <PlannedNotice
      title={title}
      eyebrow="Coming in a later phase"
      description="We are still building this page. Until it is ready, message us on WhatsApp and we will help you directly."
    />
  );
}
