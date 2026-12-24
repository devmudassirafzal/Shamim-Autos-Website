import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BeforeAfter } from '@/components/services/BeforeAfter';
import { WhatsAppButton } from '@/components/ui/button';
import { whatsappLink } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { productHref } from '@/lib/product';
import { getLookbookItem } from '@/server/content';

export const revalidate = 3600;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const look = await getLookbookItem((await params).slug);
  if (!look) return { title: 'Look not found', robots: { index: false } };
  return {
    title: look.title,
    description: look.description ?? `${look.title}, styled at Shamim Autos.`,
    alternates: { canonical: `/lookbook/${look.slug}` },
    openGraph: { images: [look.coverUrl] },
  };
}

export default async function LookPage({ params }: Props) {
  const look = await getLookbookItem((await params).slug);
  if (!look) notFound();
  const sizes = '(min-width: 1024px) 60vw, 92vw';

  return (
    <article className="container-page grid gap-section py-section">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
        <div className="overflow-hidden rounded-card border border-line">
          {look.beforeUrl ? (
            <BeforeAfter title={look.title} before={look.beforeUrl} after={look.coverUrl} sizes={sizes} />
          ) : (
            <div className="relative aspect-[4/3] bg-raised">
              <Image
                src={look.coverUrl}
                alt={look.title}
                fill
                priority
                sizes={sizes}
                className="object-cover"
              />
            </div>
          )}
        </div>
        <header className="grid gap-4">
          <Link href="/lookbook" className="text-muted type-small hover:text-fg">
            ← Lookbook
          </Link>
          <h1 className="text-chrome type-h1">{look.title}</h1>
          {look.vehicle && <p className="font-mono type-mono-label text-accent-ink">{look.vehicle}</p>}
          {look.description && (
            <p className="whitespace-pre-line text-muted type-body-lg">{look.description}</p>
          )}
          <div>
            <WhatsAppButton
              href={whatsappLink(`Hi Shamim Autos, I want a look like "${look.title}" for my car.`)}
            >
              Get this look
            </WhatsAppButton>
          </div>
        </header>
      </div>

      {look.mediaUrls.length > 0 && (
        <section className="grid gap-4">
          <h2 className="type-h3">More pictures</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {look.mediaUrls.map((url, index) => (
              <li
                key={url}
                className="relative aspect-[4/3] overflow-hidden rounded-card border border-line bg-raised"
              >
                <Image
                  src={url}
                  alt={`${look.title}, picture ${index + 2}`}
                  fill
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                  className="object-cover"
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {look.products.length > 0 && (
        <section className="grid gap-4">
          <h2 className="type-h3">Shop this look</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {look.products.map(({ product }) => {
              const image = product.images[0];
              const price = product.variants[0]?.pricePaisa;
              return (
                <li key={product.slug}>
                  <Link
                    href={productHref(product.slug)}
                    prefetch={false}
                    className="grid gap-3 rounded-card border border-line bg-surface p-3 hover:border-neon/60"
                  >
                    <span className="relative aspect-square overflow-hidden rounded-control bg-raised">
                      {image && (
                        <Image
                          src={image.url}
                          alt={image.alt ?? product.name}
                          fill
                          sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 92vw"
                          className="object-contain"
                        />
                      )}
                    </span>
                    <span className="line-clamp-2 font-medium type-small">{product.name}</span>
                    {price !== undefined && (
                      <span className="tabular-nums type-small">{formatPaisa(price)}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </article>
  );
}
