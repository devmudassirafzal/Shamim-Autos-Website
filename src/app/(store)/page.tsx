import { Quote, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { CarLine } from '@/components/brand/CarLine';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { HeroVideo } from '@/components/home/HeroVideo';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { VehicleFinder } from '@/components/vehicle/VehicleFinder';
import { whatsappLink } from '@/config/site';
import { activePromos, featuredCategories, getHomeContent, getTestimonials } from '@/server/content';

// Saving in Content, Home page refreshes this page at once; the ten minutes start and stop scheduled banners.
export const revalidate = 600;

export default async function HomePage() {
  const home = await getHomeContent();
  const [promos, categories, testimonials] = await Promise.all([
    activePromos(),
    featuredCategories(home.featuredCategoryIds),
    getTestimonials(),
  ]);
  const { hero } = home;

  return (
    <>
      {promos.length > 0 && (
        <aside aria-label="Offers" className="border-b border-line bg-surface">
          <ul className="container-page grid divide-y divide-line">
            {promos.map((promo) => (
              <li
                key={promo.id}
                className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-3 text-center type-small"
              >
                <span aria-hidden className="h-3 w-1.5 -skew-x-[24deg] bg-signal" />
                <span>
                  {promo.title && <strong className="font-semibold">{promo.title} </strong>}
                  {promo.text}
                </span>
                {promo.linkHref && (
                  <Link
                    href={promo.linkHref}
                    prefetch={false}
                    className="font-medium text-accent-ink underline underline-offset-4"
                  >
                    {promo.linkLabel || 'See more'}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </aside>
      )}

      <section className="relative isolate overflow-hidden texture-grid">
        {hero.posterUrl && (
          <Image
            src={hero.posterUrl}
            alt=""
            fill
            priority
            sizes="100vw"
            className="-z-20 object-cover opacity-25"
          />
        )}
        {hero.videoUrl && <HeroVideo src={hero.videoUrl} />}
        <SpeedLines />
        <div className="container-page grid gap-8 py-section">
          <h1 className="max-w-5xl type-display-xl">
            <span className="block text-chrome">{hero.line1}</span>
            {hero.line2 && <span className="block text-glow">{hero.line2}</span>}
          </h1>
          {hero.text && <p className="max-w-xl text-muted type-body-lg">{hero.text}</p>}
          <div className="grid max-w-5xl gap-3">
            <h2 className="type-mono-label text-accent-ink">Find parts for your car</h2>
            <VehicleFinder size="hero" />
          </div>
          <div className="flex flex-wrap gap-4">
            <Button asChild size="lg" variant="secondary">
              <Link href={hero.primaryHref}>{hero.primaryLabel}</Link>
            </Button>
            <WhatsAppButton size="lg" href={whatsappLink()}>
              {hero.whatsappLabel}
            </WhatsAppButton>
          </div>
          <CarLine className="mt-4 w-full text-fg" stroke="currentColor" />
        </div>
      </section>

      {home.trust.length > 0 && (
        <section aria-label="Why shop with us" className="border-y border-line bg-surface">
          <ul className="container-page grid gap-6 py-8 sm:grid-cols-2 lg:grid-cols-3">
            {home.trust.map((item) => (
              <li key={item.title} className="grid gap-1 border-l-2 border-neon pl-4">
                <span className="font-semibold">{item.title}</span>
                {item.text && <span className="text-muted type-small">{item.text}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="container-page grid gap-section py-section">
        {categories.length > 0 && (
          <section className="grid gap-8">
            <SectionHeading eyebrow="Shop" title="Popular categories" />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {categories.map((category) => (
                <li key={category.id}>
                  <Link
                    href={`/shop/${category.path}`}
                    prefetch={false}
                    className="group grid h-full content-start gap-3 rounded-card border border-line bg-surface p-3 transition-[border-color,box-shadow] duration-base hover:border-neon/60 hover:shadow-glow-sm"
                  >
                    <span className="relative aspect-[4/3] overflow-hidden rounded-control bg-raised texture-carbon">
                      {category.imageUrl && (
                        <Image
                          src={category.imageUrl}
                          alt=""
                          fill
                          sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
                          className="object-cover transition-transform duration-slow group-hover:scale-[1.03]"
                        />
                      )}
                    </span>
                    <span className="px-1 font-semibold">{category.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {home.counters.length > 0 && (
          <section aria-label="In numbers">
            <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              {home.counters.map((counter) => (
                <div key={counter.label} className="grid gap-1 rounded-card border border-line p-5">
                  <dt className="order-2 text-muted type-small">{counter.label}</dt>
                  <dd className="order-1 type-h1 text-glow tabular-nums">
                    {Number(counter.value).toLocaleString('en-PK')}
                    {counter.suffix}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {testimonials.length > 0 && (
          <section className="grid gap-8">
            <SectionHeading eyebrow="Customers" title="What drivers say" />
            <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.slice(0, 6).map((item) => (
                <li
                  key={item.id}
                  className="grid content-start gap-4 rounded-card border border-line bg-surface p-6"
                >
                  <Quote aria-hidden className="size-6 text-accent-ink" />
                  {item.rating && (
                    <span className="flex gap-0.5" aria-label={`${item.rating} out of 5`}>
                      {Array.from({ length: item.rating }, (_, index) => (
                        <Star key={index} aria-hidden className="size-4 fill-neon text-neon" />
                      ))}
                    </span>
                  )}
                  <blockquote className="type-body">{item.quote}</blockquote>
                  <p className="text-muted type-small">
                    <span className="font-semibold text-fg">{item.name}</span>
                    {[item.vehicle, item.city].filter(Boolean).map((part) => ` · ${part}`)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {home.brands.length > 0 && (
          <section aria-label="Brands we stock" className="grid gap-6">
            <h2 className="type-mono-label text-accent-ink">Brands we stock</h2>
            <ul className="flex flex-wrap items-center gap-x-10 gap-y-6">
              {home.brands.map((brand) =>
                brand.logoUrl ? (
                  <li
                    key={brand.name}
                    className="relative h-10 w-28 opacity-70 grayscale transition-opacity hover:opacity-100"
                  >
                    <Image
                      src={brand.logoUrl}
                      alt={brand.name}
                      fill
                      sizes="112px"
                      className="object-contain"
                    />
                  </li>
                ) : (
                  <li key={brand.name} className="font-display text-muted type-h4">
                    {brand.name}
                  </li>
                ),
              )}
            </ul>
          </section>
        )}

        <section className="relative isolate grid gap-6 overflow-hidden rounded-card border border-line bg-surface texture-carbon p-6 sm:p-12">
          <SpeedLines />
          <SectionHeading title={home.finalCta.headline} description={home.finalCta.text} />
          <div>
            {home.finalCta.buttonHref ? (
              <Button asChild size="lg">
                <Link href={home.finalCta.buttonHref}>{home.finalCta.buttonLabel}</Link>
              </Button>
            ) : (
              <WhatsAppButton size="lg" href={whatsappLink()}>
                {home.finalCta.buttonLabel}
              </WhatsAppButton>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
