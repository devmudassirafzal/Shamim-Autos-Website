import { FaqItems, faqJsonLd } from '@/components/content/FaqItems';
import { JsonLd } from '@/components/content/JsonLd';
import { serviceTopic } from '@/lib/content';
import { getFaqs } from '@/server/content';
import { Block } from './ServiceParts';

/** The service's own questions, edited under Content, Services. Nothing shows when there are none. */
export async function ServiceFaqs({ slug }: { slug: string }) {
  const faqs = await getFaqs([serviceTopic(slug)]);
  if (!faqs.length) return null;
  return (
    <Block id="questions" eyebrow="Good to know" title="Questions & answers" className="max-w-3xl">
      <JsonLd data={faqJsonLd(faqs)} />
      <FaqItems items={faqs} />
    </Block>
  );
}
