import { ArrowRight, CalendarCheck, Camera } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ServiceFaqs } from '@/components/services/ServiceFaqs';
import { BookingForm } from '@/components/services/BookingForm';
import { PickButton } from '@/components/services/PickButton';
import { QuoteForm } from '@/components/services/QuoteForm';
import { Block, FormPanel, OfferingGrid, ServiceHero } from '@/components/services/ServiceParts';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { whatsappLink } from '@/config/site';
import { bookingPrefill, getLookbookTeaser, getService } from '@/server/services';

export const metadata: Metadata = {
  title: 'Decoration and installation',
  description:
    'LED and ambient lights, seat covers, wraps and vinyl, body kits, Android panels and cameras fitted at our workshop. Book a time or get a custom quote.',
  alternates: { canonical: '/services/decoration' },
};

type Props = { searchParams: Promise<{ product?: string }> };

export default async function DecorationPage({ searchParams }: Props) {
  const [service, prefill, lookbook, { product }] = await Promise.all([
    getService('decoration'),
    bookingPrefill(),
    getLookbookTeaser(),
    searchParams,
  ]);
  if (!service) notFound();

  return (
    <>
      <ServiceHero
        eyebrow="Fitted at our workshop"
        title={service.name}
        description={service.summary}
        imageUrl={service.imageUrl}
        fromPricePaisa={service.fromPricePaisa}
        actions={
          <>
            <PickButton pick={{}} size="lg">
              <CalendarCheck aria-hidden />
              Book installation
            </PickButton>
            <Button asChild variant="secondary" size="lg">
              <Link href="#custom">
                <Camera aria-hidden />
                Get a custom quote
              </Link>
            </Button>
          </>
        }
      />

      <div className="container-page grid gap-section py-section">
        {service.offerings.length > 0 && (
          <Block id="services" eyebrow="What we fit" title="Our decoration services">
            <OfferingGrid
              items={service.offerings}
              action={(item) => (
                <PickButton
                  pick={{ offeringId: item.id }}
                  variant="ghost"
                  size="sm"
                  className="-ml-4 justify-self-start"
                  aria-label={`Book ${item.name}`}
                >
                  Book this
                  <ArrowRight aria-hidden />
                </PickButton>
              )}
            />
          </Block>
        )}

        {lookbook.length > 0 && (
          <Block id="lookbook" eyebrow="Lookbook" title="Cars we have finished">
            <ul className="grid gap-4 sm:grid-cols-3">
              {lookbook.map((item, index) => (
                <li
                  key={item.slug}
                  className={
                    index === 0
                      ? 'relative aspect-[4/3] overflow-hidden rounded-card sm:col-span-2 sm:row-span-2 sm:aspect-auto'
                      : 'relative aspect-[4/3] overflow-hidden rounded-card'
                  }
                >
                  <Image
                    src={item.coverUrl}
                    alt={item.vehicle ? `${item.title}, ${item.vehicle}` : item.title}
                    fill
                    sizes={index === 0 ? '(min-width: 640px) 67vw, 100vw' : '(min-width: 640px) 33vw, 100vw'}
                    className="object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-void/90 to-transparent p-4 pt-12 text-white">
                    <p className="font-display font-bold">{item.title}</p>
                    {item.vehicle && <p className="text-white/70 type-small">{item.vehicle}</p>}
                  </div>
                </li>
              ))}
            </ul>
            <Button asChild variant="secondary" className="justify-self-start">
              <Link href="/lookbook">
                See the lookbook
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </Block>
        )}

        <Block id="book" eyebrow="Book online" title="Book an installation">
          <FormPanel
            aside={
              <div className="grid gap-3 rounded-card border border-line bg-surface p-6">
                <h3 className="type-h4">Bought the parts elsewhere?</h3>
                <p className="text-muted type-body">
                  We fit those too. Tell us what you have under products, and we will check it fits before you
                  come.
                </p>
                <WhatsAppButton href={whatsappLink('Hi Shamim Autos, I want to book a decoration fitting.')}>
                  Ask on WhatsApp
                </WhatsAppButton>
              </div>
            }
          >
            <BookingForm
              service="decoration"
              packages={[]}
              oilBrands={[]}
              addons={service.addons.map(({ id, name, pricePaisa }) => ({ id, name, pricePaisa }))}
              offerings={service.offerings.map(({ id, name }) => ({ id, name }))}
              prefill={{ ...prefill, products: product?.slice(0, 200) ?? '' }}
            />
          </FormPanel>
        </Block>

        <Block
          id="custom"
          eyebrow="Something special?"
          title="Get a custom quote"
          description="Full wraps, custom lighting or a complete styling job: send photos of your car and what you have in mind."
        >
          <FormPanel>
            <QuoteForm
              service="decoration"
              prefill={prefill}
              descriptionHint="What you want done, and any colours, brands or ideas you have."
            />
          </FormPanel>
        </Block>
        <ServiceFaqs slug="decoration" />
      </div>
    </>
  );
}
