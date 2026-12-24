import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { PlannedNotice } from '@/components/content/PlannedNotice';
import { SectionHeading } from '@/components/ui/section-heading';
import { formatDate } from '@/lib/admin-format';
import { getBlogPosts } from '@/server/content';

// Saving a post refreshes this page; the ten minutes let scheduled posts appear on time.
export const revalidate = 600;

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Car care tips, parts advice and styling ideas from Shamim Autos.',
  alternates: { canonical: '/blog' },
};

export default async function BlogPage() {
  const posts = await getBlogPosts();
  if (!posts.length) return <PlannedNotice title="Blog" />;
  return (
    <div className="container-page grid gap-section py-section">
      <SectionHeading
        as="h1"
        eyebrow="Blog"
        title="Tips from the workshop"
        description="Car care, parts advice and styling ideas."
      />
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, index) => (
          <li key={post.slug}>
            <Link
              href={`/blog/${post.slug}`}
              prefetch={false}
              className="group grid h-full content-start gap-4 rounded-card border border-line bg-surface p-3 transition-[border-color,box-shadow] duration-base hover:border-neon/60 hover:shadow-glow-sm"
            >
              <span className="relative aspect-[16/9] overflow-hidden rounded-control bg-raised texture-carbon">
                {post.coverUrl && (
                  <Image
                    src={post.coverUrl}
                    alt=""
                    fill
                    priority={index === 0}
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                    className="object-cover transition-transform duration-slow group-hover:scale-[1.03]"
                  />
                )}
              </span>
              <span className="grid gap-2 px-2 pb-2">
                <span className="font-mono type-mono-label text-muted">{formatDate(post.publishedAt!)}</span>
                <span className="type-h4">{post.title}</span>
                {post.excerpt && <span className="line-clamp-3 text-muted type-small">{post.excerpt}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
