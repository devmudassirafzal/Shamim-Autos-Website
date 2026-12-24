import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageHeader, Panel, TableWrap, Tag, tableClasses } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { formatDate, formatDateTime } from '@/lib/admin-format';
import { listBlogAdmin } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Blog' };

export default async function BlogAdminPage() {
  await requireAdmin('content', '/admin/content/blog');
  const posts = await listBlogAdmin();
  const now = new Date();
  const add = (
    <Button asChild size="sm">
      <Link href="/admin/content/blog/new">
        <Plus aria-hidden /> New post
      </Link>
    </Button>
  );
  return (
    <>
      <PageHeader back={{ href: '/admin/content', label: 'Content' }} title="Blog" actions={add} />
      <Panel>
        {posts.length ? (
          <TableWrap label="Blog posts">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>Post</th>
                  <th>State</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => {
                  const scheduled = post.status === 'PUBLISHED' && post.publishedAt && post.publishedAt > now;
                  return (
                    <tr key={post.id} className={tableClasses.row}>
                      <td>
                        <Link href={`/admin/content/blog/${post.id}`} className="font-medium hover:underline">
                          {post.title}
                        </Link>
                        <span className="block font-mono type-mono-label text-muted">/blog/{post.slug}</span>
                      </td>
                      <td>
                        {scheduled ? (
                          <Tag tone="info">Scheduled {formatDateTime(post.publishedAt!)}</Tag>
                        ) : post.status === 'PUBLISHED' ? (
                          <Tag tone="good">Published</Tag>
                        ) : (
                          <Tag>{post.status === 'DRAFT' ? 'Draft' : 'Archived'}</Tag>
                        )}
                      </td>
                      <td className="text-muted">{formatDate(post.updatedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty title="No posts yet" text="Car care tips bring visitors from Google." action={add} />
        )}
      </Panel>
    </>
  );
}
