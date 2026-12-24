import { ChevronDown } from 'lucide-react';

/** Questions that open in place. Plain details elements: they work before any script loads. */
export function FaqItems({ items }: { items: { id: string; question: string; answer: string }[] }) {
  return (
    <div className="grid divide-y divide-line rounded-card border border-line bg-surface">
      {items.map((item) => (
        <details key={item.id} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-medium sm:px-6 [&::-webkit-details-marker]:hidden">
            {item.question}
            <ChevronDown
              aria-hidden
              className="size-5 shrink-0 text-muted transition-transform duration-base group-open:rotate-180"
            />
          </summary>
          <p className="px-4 pb-5 whitespace-pre-line text-muted type-body sm:px-6">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export const faqJsonLd = (items: { question: string; answer: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: items.map((item) => ({
    '@type': 'Question',
    name: item.question,
    acceptedAnswer: { '@type': 'Answer', text: item.answer },
  })),
});
