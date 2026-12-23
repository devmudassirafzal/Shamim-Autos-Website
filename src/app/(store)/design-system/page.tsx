import { Heart, Wrench } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { CarLine } from '@/components/brand/CarLine';
import { Badge, type BadgeStatus } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Pagination } from '@/components/ui/pagination';
import { Price } from '@/components/ui/price';
import { Rating } from '@/components/ui/rating';
import { SectionHeading } from '@/components/ui/section-heading';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states';
import { whatsappLink } from '@/config/site';
import { rupees } from '@/lib/money';
import { ChoiceDemo, DisclosureDemo, OverlayDemo, PickerDemo } from './demos';

export const metadata: Metadata = { title: 'Design system', robots: { index: false, follow: false } };

const COLOURS = [
  ['Void', 'var(--void)', '#050607'],
  ['Carbon', 'var(--carbon)', '#0E1012'],
  ['Graphite', 'var(--graphite)', '#1A1D21'],
  ['Neon light', 'var(--neon-light)', '#C4FF24'],
  ['Neon', 'var(--neon)', '#90F20D'],
  ['Neon deep', 'var(--neon-deep)', '#4BDF01'],
  ['Chrome', 'linear-gradient(180deg, #fff, #c2c3c9 60%, #dfdfe2)', 'Gradient'],
  ['Signal', 'var(--signal)', '#EE0708'],
] as const;

const ROLES = [
  'bg',
  'surface',
  'surface-raised',
  'surface-hover',
  'fg',
  'fg-muted',
  'accent-ink',
  'danger-ink',
];

const TYPE = [
  ['display-xl', 'type-display-xl', 'Built to move'],
  ['display-lg', 'type-display-lg', 'Built to move'],
  ['h1', 'type-h1', 'Brake system'],
  ['h2', 'type-h2', 'Parts for your Corolla'],
  ['h3', 'type-h3', 'Front ceramic brake pads'],
  ['h4', 'type-h4', 'Delivery and pickup'],
  ['body-lg', 'type-body-lg', 'Spare parts and decoration, delivered all over Pakistan.'],
  ['body', 'type-body', 'Check the part number on your old part before you order.'],
  ['small', 'type-small text-muted', 'Delivery is added at checkout.'],
  ['mono-label', 'type-mono-label text-muted', 'Part no. DEMO-PN-0014'],
] as const;

const BADGES: BadgeStatus[] = ['in-stock', 'low-stock', 'out-of-stock', 'sale', 'new', 'fits'];
const SPACES = [1, 2, 3, 4, 6, 8, 12, 16];
const GLOWS = [
  ['Small', 'shadow-glow-sm'],
  ['Medium', 'shadow-glow-md'],
  ['Large', 'shadow-glow-lg'],
] as const;
const DURATIONS = [
  ['fast', '150 ms', 'duration-fast'],
  ['base', '250 ms', 'duration-base'],
  ['slow', '400 ms', 'duration-slow'],
  ['slower', '700 ms', 'duration-slower'],
] as const;
const LAYERS = ['sticky 30', 'header 40', 'float 45', 'overlay 50', 'popover 60', 'toast 70', 'tooltip 80'];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-8 border-t border-line py-16">
      <SectionHeading title={title} description={description} />
      {children}
    </section>
  );
}

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid min-w-0 content-start gap-4">
    <h3 className="type-mono-label text-muted">{label}</h3>
    {children}
  </div>
);

const Wrap = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-3">{children}</div>
);

export default function DesignSystemPage() {
  return (
    <div className="container-page">
      <SectionHeading
        as="h1"
        eyebrow="Internal page"
        title="Design system"
        description="Every token and component in one place. Use the theme switch in the footer or mobile menu to check both themes. Hover, press and tab through things to see their states."
        className="py-16"
      />

      <Section title="Logo" description="Always on a dark surface, never stretched or recoloured.">
        <div className="surface-dark grid gap-8 rounded-card border border-line p-6 sm:p-12 lg:grid-cols-2">
          <Image src="/brand/logo-full.png" alt="Full logo" width={1564} height={430} sizes="600px" />
          <div className="grid content-center gap-8">
            <Image
              src="/brand/logo-mark.png"
              alt="Car and gear mark"
              width={1202}
              height={186}
              sizes="600px"
            />
            <Image src="/brand/icon-192.png" alt="App icon" width={64} height={64} />
          </div>
        </div>
        <Group label="CarLine, drawing itself">
          <CarLine
            title="Car outline from the logo"
            className="w-full text-fg [&_path]:animate-draw [&_path]:[stroke-dasharray:1]"
            stroke="currentColor"
          />
        </Group>
      </Section>

      <Section title="Colour">
        <Group label="Brand">
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {COLOURS.map(([name, background, value]) => (
              <li key={name} className="overflow-hidden rounded-card border border-line-strong bg-surface">
                <div className="h-24 border-b border-line" style={{ background }} />
                <p className="px-4 pt-3 font-medium type-small">{name}</p>
                <p className="px-4 pb-3 type-mono-label text-muted">{value}</p>
              </li>
            ))}
          </ul>
        </Group>
        <Group label="Roles, which change with the theme">
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {ROLES.map((role) => (
              <li key={role} className="flex items-center gap-3">
                <span
                  className="size-10 shrink-0 rounded-pill border border-line-strong"
                  style={{ background: `var(--${role})` }}
                />
                <code className="font-mono text-xs">{role}</code>
              </li>
            ))}
          </ul>
        </Group>
      </Section>

      <Section title="Typography" description="Sizes scale smoothly between phone and desktop.">
        <ul className="grid gap-8">
          {TYPE.map(([name, className, sample]) => (
            <li key={name} className="grid min-w-0 gap-2 md:grid-cols-[160px_1fr] md:items-baseline">
              <code className="font-mono text-xs text-muted">{name}</code>
              <span className={`${className} min-w-0 break-words`}>{sample}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Space, shape and depth">
        <div className="grid gap-12 md:grid-cols-2">
          <Group label="Spacing, 8px grid">
            <ul className="grid gap-2">
              {SPACES.map((step) => (
                <li key={step} className="flex items-center gap-4">
                  <code className="w-12 font-mono text-xs text-muted">{step * 8}px</code>
                  <span className="h-3 bg-neon" style={{ width: `var(--space-${step})` }} />
                </li>
              ))}
            </ul>
          </Group>
          <Group label="Radius">
            <div className="flex flex-wrap gap-4 type-small">
              <div className="grid h-24 w-36 place-items-center rounded-card border border-control">
                12px card
              </div>
              <div className="grid h-12 w-36 place-items-center rounded-pill border border-control">Pill</div>
            </div>
          </Group>
          <Group label="Shadows">
            <div className="flex flex-wrap gap-6 type-small">
              <div className="grid size-28 place-items-center rounded-card bg-raised shadow-card">Card</div>
              <div className="grid size-28 place-items-center rounded-card bg-raised shadow-overlay">
                Overlay
              </div>
            </div>
          </Group>
          <Group label="Lime glow">
            <div className="flex flex-wrap gap-6 type-small">
              {GLOWS.map(([name, className]) => (
                <div
                  key={name}
                  className={`grid size-20 place-items-center rounded-card border border-neon bg-surface ${className}`}
                >
                  {name}
                </div>
              ))}
            </div>
          </Group>
          <Group label="Motion, hover or tap the panel">
            <div
              className="group grid gap-4 rounded-card border border-line bg-surface p-6"
              tabIndex={0}
              role="group"
              aria-label="Motion speeds"
            >
              {DURATIONS.map(([name, time, className]) => (
                <div key={name} className="grid grid-cols-[112px_1fr] items-center">
                  <code className="font-mono text-xs text-muted">
                    {name} {time}
                  </code>
                  <span
                    className={`block h-2 origin-left scale-x-10 rounded-pill bg-neon transition-transform ease-out-expo group-hover:scale-x-100 group-focus:scale-x-100 ${className}`}
                  />
                </div>
              ))}
            </div>
          </Group>
          <Group label="Layers">
            <ul className="flex flex-wrap gap-2">
              {LAYERS.map((layer) => (
                <li
                  key={layer}
                  className="rounded-pill border border-line-strong px-3 py-1 font-mono text-xs"
                >
                  {layer}
                </li>
              ))}
            </ul>
          </Group>
        </div>
      </Section>

      <Section title="Textures">
        <div className="grid gap-4 md:grid-cols-3">
          {['texture-noise', 'texture-carbon', 'texture-grid'].map((texture) => (
            <div
              key={texture}
              className={`${texture} grid h-48 place-items-center rounded-card border border-line bg-surface font-mono text-xs`}
            >
              {texture}
            </div>
          ))}
        </div>
        <div className="grid gap-6">
          <p className="w-fit text-chrome type-display-lg">Chrome text</p>
          <p className="type-display-lg text-glow">Neon text</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="grid gap-8 md:grid-cols-2">
          <Group label="Primary">
            <Wrap>
              <Button>Add to cart</Button>
              <Button disabled>Add to cart</Button>
              <Button loading>Add to cart</Button>
            </Wrap>
          </Group>
          <Group label="Secondary">
            <Wrap>
              <Button variant="secondary">View details</Button>
              <Button variant="secondary" disabled>
                View details
              </Button>
              <Button variant="secondary" loading>
                View details
              </Button>
            </Wrap>
          </Group>
          <Group label="Ghost">
            <Wrap>
              <Button variant="ghost">Cancel</Button>
              <Button variant="ghost" disabled>
                Cancel
              </Button>
              <Button variant="ghost" loading>
                Cancel
              </Button>
            </Wrap>
          </Group>
          <Group label="Icon">
            <Wrap>
              <Button size="icon" aria-label="Book a service">
                <Wrench aria-hidden />
              </Button>
              <Button size="icon" variant="secondary" aria-label="Save to wishlist">
                <Heart aria-hidden />
              </Button>
              <Button size="icon" variant="secondary" disabled aria-label="Save to wishlist, unavailable">
                <Heart aria-hidden />
              </Button>
              <Button size="icon" variant="secondary" loading aria-label="Saving to wishlist">
                <Heart aria-hidden />
              </Button>
            </Wrap>
          </Group>
          <Group label="WhatsApp and danger">
            <Wrap>
              <WhatsAppButton href={whatsappLink()}>Ask on WhatsApp</WhatsAppButton>
              <Button variant="danger">Delete</Button>
            </Wrap>
          </Group>
          <Group label="Sizes">
            <Wrap>
              <Button size="sm">Small</Button>
              <Button>Medium</Button>
              <Button size="lg">Large</Button>
            </Wrap>
          </Group>
        </div>
      </Section>

      <Section title="Badges, price and rating">
        <Wrap>
          {BADGES.map((status) => (
            <Badge key={status} status={status} />
          ))}
        </Wrap>
        <div className="flex flex-wrap items-center gap-x-12 gap-y-6">
          <Price amount={rupees(12500)} />
          <Price amount={rupees(12500)} compareAt={rupees(14500)} />
          <Price amount={rupees(24500)} compareAt={rupees(28000)} size="lg" />
          <Rating value={4.3} count={28} />
          <Rating value={0} count={0} />
        </div>
      </Section>

      <Section title="Forms">
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
          <Field label="Full name" htmlFor="ds-name">
            <Input id="ds-name" autoComplete="off" />
          </Field>
          <Field label="Phone" htmlFor="ds-phone" hint="We call this number to confirm your order.">
            <Input id="ds-phone" type="tel" autoComplete="off" aria-describedby="ds-phone-note" />
          </Field>
          <Field label="Email" htmlFor="ds-email" error="Enter a full email, like name@example.com.">
            <Input id="ds-email" defaultValue="name@" aria-invalid aria-describedby="ds-email-note" />
          </Field>
          <Field label="City" htmlFor="ds-city">
            <Input id="ds-city" defaultValue="Lahore" disabled />
          </Field>
          <PickerDemo />
          <Field label="Order note" htmlFor="ds-note" className="md:col-span-2">
            <Textarea id="ds-note" />
          </Field>
        </div>
        <ChoiceDemo />
      </Section>

      <Section title="Tabs and accordion">
        <DisclosureDemo />
      </Section>

      <Section title="Overlays and messages">
        <OverlayDemo />
      </Section>

      <Section title="Navigation">
        <Breadcrumbs
          items={[
            { label: 'Shop', href: '/shop' },
            { label: 'Spare Parts', href: '/shop/spare-parts' },
            { label: 'Brake System' },
          ]}
        />
        <Pagination page={4} total={12} hrefFor={(page) => `/design-system?page=${page}`} />
      </Section>

      <Section title="Empty, error and loading">
        <div className="grid gap-6 lg:grid-cols-2">
          <EmptyState
            title="Your cart is empty"
            description="Parts and accessories you add will show up here."
            action={<Button>Start shopping</Button>}
          />
          <ErrorState
            title="Products didn't load"
            description="Check your connection and try again."
            action={<Button variant="secondary">Try again</Button>}
          />
        </div>
        <div className="grid w-full max-w-sm gap-3" role="status" aria-label="Loading example">
          <Skeleton className="aspect-square" />
          <Skeleton className="h-6 w-3/4" />
          <Skeleton className="h-6 w-1/3" />
        </div>
      </Section>
    </div>
  );
}
