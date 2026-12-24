import type { Metadata } from 'next';
import Link from 'next/link';
import { CarLine } from '@/components/brand/CarLine';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { site, whatsappLink } from '@/config/site';
import { getAboutContent } from '@/server/content';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'About us',
  description: `${site.name}: car spare parts, oils and decoration, with a workshop for oil changes, turning work and installation.`,
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const about = await getAboutContent();
  return (
    <>
      <section className="relative isolate overflow-hidden texture-grid">
        <SpeedLines />
        <div className="container-page grid gap-6 py-section">
          <SectionHeading as="h1" eyebrow="About us" title={site.name} description={about.intro} />
          <CarLine className="w-full text-fg opacity-40" stroke="currentColor" />
        </div>
      </section>

      <div className="container-page grid gap-section pb-section">
        {about.sections.map((section) => (
          <section key={section.title} className="grid max-w-3xl gap-4">
            <h2 className="text-chrome type-h2">{section.title}</h2>
            {section.body
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line text-muted type-body-lg">
                  {paragraph}
                </p>
              ))}
          </section>
        ))}

        {about.timeline.length > 0 && (
          <section className="grid gap-8">
            <SectionHeading eyebrow="Our road" title="How we got here" />
            <ol className="relative grid gap-8 border-l border-line pl-6 sm:pl-8">
              {about.timeline.map((entry) => (
                <li key={`${entry.year}-${entry.title}`} className="relative grid gap-1">
                  <span
                    aria-hidden
                    className="absolute top-2 -left-[calc(1.5rem+5px)] size-2.5 rounded-full bg-neon shadow-glow-sm sm:-left-[calc(2rem+5px)]"
                  />
                  <span className="font-mono type-mono-label text-accent-ink">{entry.year}</span>
                  <h3 className="type-h4">{entry.title}</h3>
                  {entry.text && <p className="max-w-2xl text-muted type-body">{entry.text}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        <section className="grid gap-6 rounded-card border border-line bg-surface p-6 sm:p-10">
          <SectionHeading
            title="Visit or message us"
            description={`Call or WhatsApp ${site.phone.display}.`}
          />
          <div className="flex flex-wrap gap-3">
            <WhatsAppButton href={whatsappLink()}>Message on WhatsApp</WhatsAppButton>
            <Button asChild variant="secondary">
              <Link href="/services">Our services</Link>
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
