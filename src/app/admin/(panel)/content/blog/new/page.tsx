import type { Metadata } from 'next';
import { BlogForm } from '@/components/admin/content/PageEditors';
import { PageHeader, Panel } from '@/components/admin/ui';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'New post' };

export default async function NewPostPage() {
  await requireAdmin('content', '/admin/content/blog/new');
  return (
    <>
      <PageHeader back={{ href: '/admin/content/blog', label: 'Blog' }} title="New post" />
      <Panel>
        <BlogForm
          postId={null}
          initial={{
            title: '',
            slug: '',
            excerpt: '',
            body: null,
            coverUrl: '',
            seoTitle: '',
            seoDescription: '',
            status: 'DRAFT',
            publishedAt: '',
          }}
        />
      </Panel>
    </>
  );
}
