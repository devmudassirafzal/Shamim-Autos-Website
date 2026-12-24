import type { Metadata } from 'next';
import { FaqItems, faqJsonLd } from '@/components/content/FaqItems';
import { JsonLd } from '@/components/content/JsonLd';
import { PlannedNotice } from '@/components/content/PlannedNotice';
import { WhatsAppButton } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { whatsappLink } from '@/config/site';
import { FAQ_TOPICS } from '@/lib/content';
import { getFaqs } from '@/server/content';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Questions & answers',
  description:
    'Ordering, delivery, payment, returns and fitment: answers to what customers ask Shamim Autos most.',
  alternates: { canonical: '/faq' },
};

export default async function FaqPage() {
  const faqs = await getFaqs();
  if (!faqs.length) return <PlannedNotice title="Questions & answers" />;
  const groups = FAQ_TOPICS.map((topic) => ({
    ...topic,
    items: faqs.filter((item) => item.topic === topic.key),
  })).filter((group) => group.items.length);

  return (
    <div className="container-page grid gap-section py-section">
      <JsonLd data={faqJsonLd(faqs)} />
      <SectionHeading
        as="h1"
        eyebrow="Help"
        title="Questions & answers"
        description="Can't find your answer? Message us on WhatsApp and we will reply quickly."
      />
      {groups.length > 1 && (
        <nav aria-label="Topics" className="-mt-8 flex flex-wrap gap-2">
          {groups.map((group) => (
            <a
              key={group.key}
              href={`#${group.key}`}
              className="inline-flex h-10 items-center rounded-pill border border-line-strong px-4 type-small hover:border-fg"
            >
              {group.label}
            </a>
          ))}
        </nav>
      )}
      {groups.map((group) => (
        <section key={group.key} id={group.key} className="grid max-w-3xl scroll-mt-24 gap-4">
          <h2 className="type-h3">{group.label}</h2>
          <FaqItems items={group.items} />
        </section>
      ))}
      <div>
        <WhatsAppButton size="lg" href={whatsappLink('Hi Shamim Autos, I have a question.')}>
          Ask on WhatsApp
        </WhatsAppButton>
      </div>
    </div>
  );
}
