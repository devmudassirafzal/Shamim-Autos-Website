import Link from 'next/link';
import { CarLine } from '@/components/brand/CarLine';
import { SpeedLines } from '@/components/brand/SpeedLines';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { VehicleFinder } from '@/components/vehicle/VehicleFinder';
import { whatsappLink } from '@/config/site';

export default function HomePage() {
  return (
    <section className="relative isolate overflow-hidden texture-grid">
      <SpeedLines />
      <div className="container-page grid gap-8 py-section">
        <h1 className="max-w-5xl type-display-xl">
          <span className="block text-chrome">Parts that fit.</span>
          <span className="block text-glow">Style that shows.</span>
        </h1>
        <p className="max-w-xl text-muted type-body-lg">
          Spare parts, oils and car decoration, delivered all over Pakistan. Oil change, turning work and
          installation at our workshop.
        </p>
        <div className="grid max-w-5xl gap-3">
          <h2 className="type-mono-label text-accent-ink">Find parts for your car</h2>
          <VehicleFinder size="hero" />
        </div>
        <div className="flex flex-wrap gap-4">
          <Button asChild size="lg" variant="secondary">
            <Link href="/shop">Browse the shop</Link>
          </Button>
          <WhatsAppButton size="lg" href={whatsappLink()}>
            Ask on WhatsApp
          </WhatsAppButton>
        </div>
        <CarLine className="mt-4 w-full text-fg" stroke="currentColor" />
      </div>
    </section>
  );
}
