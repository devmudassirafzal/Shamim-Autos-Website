import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { PlannedNotice } from '@/components/content/PlannedNotice';
import { SectionHeading } from '@/components/ui/section-heading';
import { getLookbook } from '@/server/content';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Lookbook',
  description:
    'Cars styled at Shamim Autos: lighting, interiors, wraps and more, with before and after pictures.',
  alternates: { canonical: '/lookbook' },
};

export default async function LookbookPage() {
  const looks = await getLookbook();
  if (!looks.length) return <PlannedNotice title="Lookbook" />;
  return (
    <div className="container-page grid gap-section py-section">
      <SectionHeading
        as="h1"
        eyebrow="Lookbook"
        title="Cars we styled"
        description="Lighting, interiors, wraps and more. Tap a car to see the details."
      />
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {looks.map((look, index) => (
          <li key={look.slug}>
            <Link href={`/lookbook/${look.slug}`} prefetch={false} className="group grid gap-3">
              <span className="relative aspect-[4/5] overflow-hidden rounded-card border border-line bg-raised">
                <Image
                  src={look.coverUrl}
                  alt={look.title}
                  fill
                  priority={index === 0}
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
                  className="object-cover transition-transform duration-slow group-hover:scale-[1.03]"
                />
              </span>
              <span className="grid gap-1">
                <span className="type-h4">{look.title}</span>
                {look.vehicle && <span className="font-mono type-mono-label text-muted">{look.vehicle}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
