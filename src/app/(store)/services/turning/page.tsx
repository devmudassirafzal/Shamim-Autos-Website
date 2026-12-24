import { ServiceFaqs } from '@/components/services/ServiceFaqs';
import { Camera, HandCoins, PackageCheck, Truck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BeforeAfter } from '@/components/services/BeforeAfter';
import { QuoteForm } from '@/components/services/QuoteForm';
import { Block, FormPanel, OfferingGrid, ServiceHero, Steps } from '@/components/services/ServiceParts';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { whatsappLink } from '@/config/site';
import { bookingPrefill, getService } from '@/server/services';

export const metadata: Metadata = {
  title: 'Turning and lathe work',
  description:
    'Bushes made, shafts repaired, pulleys trued, flywheels, drums and discs skimmed, and parts made to size. Send a photo for a quote.',
  alternates: { canonical: '/services/turning' },
};

const STEPS = [
  { title: 'Send a photo', text: 'Photos of the part, and its sizes if you have them.', icon: <Camera /> },
  {
    title: 'Get a quote',
    text: 'We call or WhatsApp you with a price and a time, usually within a day.',
    icon: <HandCoins />,
  },
  {
    title: 'Drop it off',
    text: 'Bring the part or the car to our workshop, or send it by courier.',
    icon: <Truck />,
  },
  {
    title: 'Collect it',
    text: 'We tell you when it is ready. Pay when you collect.',
    icon: <PackageCheck />,
  },
];

export default async function TurningPage() {
  const [service, prefill] = await Promise.all([getService('turning'), bookingPrefill()]);
  if (!service) notFound();

  return (
    <>
      <ServiceHero
        eyebrow="Lathe and machining"
        title={service.name}
        description={service.summary}
        imageUrl={service.imageUrl}
        fromPricePaisa={service.fromPricePaisa}
        actions={
          <>
            <Button asChild size="lg">
              <Link href="#quote">
                <Camera aria-hidden />
                Get a quote
              </Link>
            </Button>
            <WhatsAppButton size="lg" href={whatsappLink('Hi Shamim Autos, I need turning work done.')}>
              Send photos on WhatsApp
            </WhatsAppButton>
          </>
        }
      />

      <div className="container-page grid gap-section py-section">
        {service.offerings.length > 0 && (
          <Block id="jobs" eyebrow="What we make and repair" title="Job types">
            <OfferingGrid items={service.offerings} />
          </Block>
        )}

        <Block id="process" eyebrow="How it works" title="Four steps, no guesswork">
          <Steps steps={STEPS} />
        </Block>

        {service.gallery.length > 0 && (
          <Block
            id="gallery"
            eyebrow="Our work"
            title="Before and after"
            description="Drag the handle to compare."
          >
            <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {service.gallery.map((item) => (
                <BeforeAfter
                  key={item.id}
                  title={item.title}
                  before={item.beforeUrl}
                  after={item.afterUrl}
                  sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
                />
              ))}
            </div>
          </Block>
        )}

        <Block id="quote" eyebrow="Free quote" title="Request a quote">
          <FormPanel
            aside={
              <div className="grid gap-3 rounded-card border border-line bg-surface p-6">
                <h3 className="type-h4">For the best quote</h3>
                <ul className="grid list-disc gap-2 pl-5 text-muted type-body">
                  <li>Photograph the part from two or three sides.</li>
                  <li>Put a ruler or coin next to it for scale.</li>
                  <li>Tell us what it fits: the car, and where it goes.</li>
                </ul>
              </div>
            }
          >
            <QuoteForm
              service="turning"
              prefill={prefill}
              measurements
              descriptionHint="What the part is, what is wrong with it, and what it fits."
            />
          </FormPanel>
        </Block>
        <ServiceFaqs slug="turning" />
      </div>
    </>
  );
}
