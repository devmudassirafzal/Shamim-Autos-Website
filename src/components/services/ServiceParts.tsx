import { ArrowRight } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { formatPaisa } from '@/lib/money';
import { cn } from '@/lib/utils';
import { HoverVideo } from './HoverVideo';
import { offeringIcon } from './service-icons';

type CardService = {
  slug: string;
  name: string;
  summary: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  fromPricePaisa: number | null;
};

/** A tall photo card for the services overview. The photo drifts and the loop plays on hover, on desktops. */
export function ServiceCard({
  service,
  index,
  priority,
}: {
  service: CardService;
  index: number;
  priority?: boolean;
}) {
  return (
    <Link
      href={`/services/${service.slug}`}
      data-hover-card
      className="group @container relative isolate flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-card border border-line bg-carbon p-6 text-white shadow-overlay transition-[border-color,box-shadow] duration-slow hover:border-neon/60 hover:shadow-glow-md focus-visible:border-neon sm:p-8 lg:min-h-[36rem]"
    >
      <div className="absolute inset-0 -z-10 texture-carbon">
        {service.imageUrl && (
          <Image
            src={service.imageUrl}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1024px) 33vw, 100vw"
            className="object-cover transition-transform duration-[2400ms] ease-out-expo group-hover:scale-[1.06] motion-reduce:transition-none"
          />
        )}
        {service.videoUrl && <HoverVideo src={service.videoUrl} />}
        <div className="absolute inset-0 bg-linear-to-t from-void via-void/70 to-void/10" />
      </div>
      <span className="absolute top-6 left-6 font-mono text-sm text-white/70 sm:top-8 sm:left-8">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="grid gap-3">
        <h2 className="text-chrome type-display-card">{service.name}</h2>
        {service.summary && <p className="max-w-md text-white/80 type-body">{service.summary}</p>}
        <div className="mt-3 flex items-center justify-between gap-4 border-t border-white/15 pt-4">
          <span className="type-body">
            {service.fromPricePaisa ? (
              <>
                <span className="text-white/70">From </span>
                <span className="font-display text-xl font-bold text-neon">
                  {formatPaisa(service.fromPricePaisa)}
                </span>
              </>
            ) : (
              <span className="text-white/70">Price on request</span>
            )}
          </span>
          <span className="grid size-12 place-items-center rounded-pill border border-white/30 transition-[transform,background-color,border-color] duration-base group-hover:translate-x-1 group-hover:border-neon group-hover:bg-neon group-hover:text-void">
            <ArrowRight className="size-5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

type HeroProps = {
  eyebrow: string;
  title: string;
  description: string | null;
  imageUrl: string | null;
  fromPricePaisa: number | null;
  actions: ReactNode;
};

/** The top of a service page: what it is, from what price, and the main actions. Kept dark in both themes. */
export function ServiceHero({ eyebrow, title, description, imageUrl, fromPricePaisa, actions }: HeroProps) {
  return (
    <section className="surface-dark relative isolate overflow-hidden border-b border-line bg-void">
      {imageUrl && (
        <div className="absolute inset-0 -z-20 opacity-45 lg:left-1/3 lg:opacity-70">
          <Image
            src={imageUrl}
            alt=""
            fill
            priority
            sizes="(min-width: 1024px) 67vw, 100vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-void via-void/85 to-void/30" />
      <SpeedLines />
      <div className="container-page grid gap-6 py-12 sm:py-16 lg:py-24">
        <Breadcrumbs
          items={[{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }, { label: title }]}
        />
        <div className="grid max-w-2xl gap-5">
          <p className="flex items-center gap-3 type-mono-label text-neon">
            <span aria-hidden className="h-3 w-1.5 -skew-x-[24deg] bg-neon" />
            {eyebrow}
          </p>
          <h1 className="text-chrome type-display-xl">{title}</h1>
          {description && <p className="text-muted type-body-lg">{description}</p>}
          {fromPricePaisa ? (
            <p className="type-body">
              <span className="text-muted">From </span>
              <span className="font-display text-2xl font-bold text-neon">{formatPaisa(fromPricePaisa)}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3 pt-2">{actions}</div>
        </div>
      </div>
    </section>
  );
}

/** A page section with an eyebrow and heading. */
export function Block({
  id,
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn('grid scroll-mt-24 gap-8 sm:gap-10', className)}
    >
      <div className="grid max-w-2xl gap-4">
        <p className="flex items-center gap-3 type-mono-label text-accent-ink">
          <span aria-hidden className="h-3 w-1.5 -skew-x-[24deg] bg-neon" />
          {eyebrow}
        </p>
        <h2 id={id ? `${id}-title` : undefined} className="text-chrome type-h2">
          {title}
        </h2>
        {description && <p className="text-muted type-body-lg">{description}</p>}
      </div>
      {children}
    </section>
  );
}

type Offering = { id: string; name: string; description: string | null; icon: string | null };

/** Job types or kinds of work, each with its icon. `action` adds a button per item. */
export function OfferingGrid({
  items,
  action,
}: {
  items: Offering[];
  action?: (item: Offering) => ReactNode;
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const Icon = offeringIcon(item.icon);
        return (
          <li
            key={item.id}
            className="group grid content-start gap-4 rounded-card border border-line bg-surface p-6 transition-[border-color,transform] duration-base hover:-translate-y-0.5 hover:border-neon/50"
          >
            <span className="grid size-12 place-items-center rounded-control border border-line bg-raised text-accent-ink transition-colors group-hover:border-neon/50">
              <Icon className="size-6" aria-hidden />
            </span>
            <h3 className="type-h4">{item.name}</h3>
            {item.description && <p className="text-muted type-body">{item.description}</p>}
            {action?.(item)}
          </li>
        );
      })}
    </ul>
  );
}

/** Numbered steps joined by a line. */
export function Steps({ steps }: { steps: { title: string; text: string; icon: ReactNode }[] }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((step, index) => (
        <li
          key={step.title}
          className="relative grid content-start gap-4 rounded-card border border-line bg-surface p-6"
        >
          <div className="flex items-center justify-between">
            <span className="grid size-12 place-items-center rounded-pill bg-neon text-void [&_svg]:size-5">
              {step.icon}
            </span>
            <span className="font-mono text-muted type-small">STEP {String(index + 1).padStart(2, '0')}</span>
          </div>
          <h3 className="type-h4">{step.title}</h3>
          <p className="text-muted type-body">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** A panel that holds a form, with the carbon texture. */
export function FormPanel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:items-start">
      <div className="rounded-card border border-line bg-surface p-5 sm:p-8">{children}</div>
      {aside && <aside className="grid gap-4 lg:sticky lg:top-28">{aside}</aside>}
    </div>
  );
}
