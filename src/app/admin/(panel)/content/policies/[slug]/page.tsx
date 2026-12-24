import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PolicyEditor } from '@/components/admin/content/PageEditors';
import { PageHeader, Panel } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { isPolicySlug, POLICIES } from '@/lib/content';
import { getPolicyBlock } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Policy' };

export default async function PolicyPage({ params }: PageProps<'/admin/content/policies/[slug]'>) {
  const { slug } = await params;
  await requireAdmin('content', `/admin/content/policies/${slug}`);
  if (!isPolicySlug(slug)) notFound();
  const row = await getPolicyBlock(slug);
  const title = row?.title ?? POLICIES.find((item) => item.slug === slug)!.title;
  return (
    <>
      <PageHeader
        back={{ href: '/admin/content/policies', label: 'Policies' }}
        title={title}
        actions={
          row?.isPublished && (
            <Button asChild size="sm" variant="secondary">
              <Link href={`/policies/${slug}`} target="_blank" prefetch={false}>
                View the page
              </Link>
            </Button>
          )
        }
      />
      <Panel className="max-w-4xl">
        <PolicyEditor
          slug={slug}
          initial={{
            title,
            body: (row?.data as { body?: unknown } | undefined)?.body ?? null,
            isPublished: row?.isPublished ?? false,
          }}
        />
      </Panel>
    </>
  );
}
