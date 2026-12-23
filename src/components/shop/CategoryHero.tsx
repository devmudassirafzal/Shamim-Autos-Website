import Image from 'next/image';
import Link from 'next/link';
import { createElement } from 'react';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { categoryIcon } from '@/components/layout/category-icons';
import { Breadcrumbs, type Crumb } from '@/components/ui/breadcrumbs';
import { cn } from '@/lib/utils';

type CategoryHeroProps = {
  title: string;
  eyebrow: string;
  description: string;
  crumbs: Crumb[];
  /** Slug that picks the icon in the brand artwork shown when there is no photo. */
  iconSlug: string;
  imageUrl?: string | null;
  chips?: { name: string; href: string }[];
};

export function CategoryHero({
  title,
  eyebrow,
  description,
  crumbs,
  iconSlug,
  imageUrl,
  chips = [],
}: CategoryHeroProps) {
  return (
    <header className="surface-dark relative isolate grid gap-6 overflow-hidden rounded-card border border-line bg-carbon texture-carbon p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] lg:items-center">
      {imageUrl ? (
        <>
          <Image
            src={imageUrl}
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover opacity-40"
          />
          <span
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-r from-void via-void/80 to-void/20"
          />
        </>
      ) : (
        <SpeedLines className="-z-10 opacity-60" />
      )}
      <div className="grid content-start gap-3">
        <Breadcrumbs items={crumbs} />
        <p className="type-mono-label text-neon">{eyebrow}</p>
        <h1 className="text-chrome type-h2 text-balance">{title}</h1>
        <p className="max-w-2xl text-muted type-body">{description}</p>
        {chips.length > 0 && (
          <ul aria-label="Sub-categories" className="flex flex-wrap gap-2 pt-2">
            {chips.map((chip) => (
              <li key={chip.href}>
                <Link
                  prefetch={false}
                  href={chip.href}
                  className="inline-flex h-10 items-center rounded-pill border border-line-strong bg-void/60 px-4 font-medium text-fg backdrop-blur transition-[border-color,box-shadow] duration-fast type-small hover:border-neon hover:shadow-glow-sm"
                >
                  {chip.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!imageUrl && (
        <div
          aria-hidden
          className={cn('relative grid aspect-square w-40 place-items-center justify-self-end max-lg:hidden')}
        >
          <span className="absolute inset-0 rounded-pill border border-neon/30 shadow-glow-md" />
          <span className="absolute inset-6 rounded-pill border border-line-strong texture-grid" />
          {createElement(categoryIcon(iconSlug), {
            className: 'size-14 text-neon drop-shadow-[0_0_18px_rgb(144_242_13/0.45)]',
            strokeWidth: 1.25,
          })}
        </div>
      )}
    </header>
  );
}
