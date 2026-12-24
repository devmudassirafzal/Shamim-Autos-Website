import type { Metadata } from 'next';
import { AboutEditor } from '@/components/admin/content/PageEditors';
import { PageHeader, Panel } from '@/components/admin/ui';
import { requireAdmin } from '@/server/admin/session';
import { getAboutContent } from '@/server/content';

export const metadata: Metadata = { title: 'About page' };

export default async function AboutContentPage() {
  await requireAdmin('content', '/admin/content/about');
  const about = await getAboutContent();
  return (
    <>
      <PageHeader back={{ href: '/admin/content', label: 'Content' }} title="About page" />
      <Panel className="max-w-4xl">
        <AboutEditor initial={about} />
      </Panel>
    </>
  );
}
