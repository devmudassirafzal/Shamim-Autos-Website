import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlannedNotice } from '@/components/content/PlannedNotice';
import { RichText } from '@/components/product/detail/RichText';
import { SectionHeading } from '@/components/ui/section-heading';
import { formatDate } from '@/lib/admin-format';
import { isPolicySlug, POLICIES } from '@/lib/content';
import { getPolicy } from '@/server/content';

// Saved policies refresh this page straight away; the hour is a safety net.
export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => POLICIES.map(({ slug }) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!isPolicySlug(slug)) return {};
  const policy = await getPolicy(slug);
  const title = policy?.title ?? POLICIES.find((item) => item.slug === slug)!.title;
  return {
    title,
    alternates: { canonical: `/policies/${slug}` },
    robots: policy ? undefined : { index: false },
  };
}

export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  if (!isPolicySlug(slug)) notFound();
  const policy = await getPolicy(slug);
  const fallback = POLICIES.find((item) => item.slug === slug)!.title;
  if (!policy) return <PlannedNotice title={fallback} />;

  return (
    <article className="container-page grid gap-8 py-section">
      <SectionHeading
        as="h1"
        eyebrow="Policy"
        title={policy.title}
        description={`Last updated ${formatDate(policy.updatedAt)}`}
      />
      <RichText
        doc={policy.body}
        className="grid max-w-3xl gap-4 text-muted type-body [&_a]:text-accent-ink [&_a]:underline [&_h2]:mt-4 [&_h2]:text-fg [&_h3]:text-fg [&_strong]:text-fg"
      />
    </article>
  );
}
