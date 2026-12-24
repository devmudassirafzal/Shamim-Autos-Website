import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BlogForm } from '@/components/admin/content/PageEditors';
import { PageHeader, Panel } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { toPakistanInput } from '@/lib/admin-format';
import { getBlogAdmin } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Post' };

export default async function PostPage({ params }: PageProps<'/admin/content/blog/[id]'>) {
  const { id } = await params;
  await requireAdmin('content', `/admin/content/blog/${id}`);
  const post = await getBlogAdmin(id);
  if (!post) notFound();
  const live = post.status === 'PUBLISHED' && post.publishedAt && post.publishedAt <= new Date();
  return (
    <>
      <PageHeader
        back={{ href: '/admin/content/blog', label: 'Blog' }}
        title={post.title}
        actions={
          live && (
            <Button asChild size="sm" variant="secondary">
              <Link href={`/blog/${post.slug}`} target="_blank" prefetch={false}>
                View the post
              </Link>
            </Button>
          )
        }
      />
      <Panel>
        <BlogForm
          postId={post.id}
          initial={{
            title: post.title,
            slug: post.slug,
            excerpt: post.excerpt ?? '',
            body: post.body,
            coverUrl: post.coverUrl ?? '',
            seoTitle: post.seoTitle ?? '',
            seoDescription: post.seoDescription ?? '',
            status: post.status,
            publishedAt: toPakistanInput(post.publishedAt),
          }}
        />
      </Panel>
    </>
  );
}
