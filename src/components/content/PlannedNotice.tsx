import Link from 'next/link';
import { CarLine } from '@/components/brand/CarLine';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { whatsappLink } from '@/config/site';

/** Stands in for a page that is not written yet, and offers WhatsApp help instead. */
export function PlannedNotice({
  title,
  eyebrow = 'Coming soon',
  description = 'We are still writing this page. Until it is ready, message us on WhatsApp and we will help you directly.',
}: {
  title: string;
  eyebrow?: string;
  description?: string;
}) {
  return (
    <div className="container-page py-section">
      <section className="relative isolate grid gap-8 overflow-hidden rounded-card border border-line bg-surface texture-carbon p-6 sm:p-12">
        <SpeedLines />
        <SectionHeading as="h1" eyebrow={eyebrow} title={title} description={description} />
        <div className="flex flex-wrap gap-3">
          <WhatsAppButton
            href={whatsappLink(`Hi Shamim Autos, I have a question about ${title.toLowerCase()}.`)}
          >
            Ask on WhatsApp
          </WhatsAppButton>
          <Button asChild variant="secondary">
            <Link href="/">Go to home</Link>
          </Button>
        </div>
        <CarLine className="w-full text-fg opacity-30" stroke="currentColor" strokeWidth={1.5} />
      </section>
    </div>
  );
}
