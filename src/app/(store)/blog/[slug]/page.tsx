import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd } from '@/components/content/JsonLd';
import { RichText } from '@/components/product/detail/RichText';
import { WhatsAppButton } from '@/components/ui/button';
import { site, whatsappLink } from '@/config/site';
import { formatDate } from '@/lib/admin-format';
import { getBlogPost } from '@/server/content';

export const revalidate = 600;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getBlogPost((await params).slug);
  if (!post) return { title: 'Post not found', robots: { index: false } };
  const description = post.seoDescription ?? post.excerpt ?? undefined;
  return {
    title: post.seoTitle ?? post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      title: post.seoTitle ?? post.title,
      description,
      publishedTime: post.publishedAt?.toISOString(),
      images: post.coverUrl ? [post.coverUrl] : undefined,
    },
  };
}

export default async function PostPage({ params }: Props) {
  const post = await getBlogPost((await params).slug);
  if (!post) notFound();
  return (
    <article className="container-page grid gap-8 py-section">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.excerpt ?? undefined,
          image: post.coverUrl ?? undefined,
          datePublished: post.publishedAt?.toISOString(),
          dateModified: post.updatedAt.toISOString(),
          author: { '@type': 'Organization', name: site.name },
          mainEntityOfPage: `${site.url}/blog/${post.slug}`,
        }}
      />
      <header className="grid max-w-3xl gap-4">
        <Link href="/blog" className="text-muted type-small hover:text-fg">
          ← Blog
        </Link>
        <h1 className="text-chrome type-h1">{post.title}</h1>
        <p className="font-mono type-mono-label text-muted">{formatDate(post.publishedAt!)}</p>
        {post.excerpt && <p className="text-muted type-body-lg">{post.excerpt}</p>}
      </header>
      {post.coverUrl && (
        <div className="relative aspect-[16/9] max-w-4xl overflow-hidden rounded-card bg-raised">
          <Image
            src={post.coverUrl}
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 56rem, 92vw"
            className="object-cover"
          />
        </div>
      )}
      <RichText
        doc={post.body}
        className="grid max-w-3xl gap-4 text-muted type-body-lg [&_a]:text-accent-ink [&_a]:underline [&_h2]:mt-6 [&_h2]:text-fg [&_h3]:mt-4 [&_h3]:text-fg [&_strong]:text-fg"
      />
      <aside className="grid max-w-3xl gap-4 rounded-card border border-line bg-surface p-6">
        <p className="type-h4">Need the part or the job done?</p>
        <div>
          <WhatsAppButton href={whatsappLink(`Hi Shamim Autos, I read "${post.title}" and have a question.`)}>
            Ask on WhatsApp
          </WhatsAppButton>
        </div>
      </aside>
    </article>
  );
}
