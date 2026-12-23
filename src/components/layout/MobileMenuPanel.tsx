'use client';

import { X } from 'lucide-react';
import Link from 'next/link';
import { Dialog as Primitive } from 'radix-ui';
import { type CSSProperties } from 'react';
import { BrandIcon } from '@/components/brand/BrandIcon';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { categoryHref, DEPARTMENTS } from '@/config/categories';
import { MAIN_LINKS } from '@/config/navigation';
import { site, whatsappLink } from '@/config/site';
import { categoryIcon } from './category-icons';
import { ThemeToggle } from './ThemeToggle';

const stagger = (index: number): CSSProperties => ({ animationDelay: `${80 + index * 50}ms` });
const bigLink = 'type-h2 flex min-h-16 w-full items-center text-fg transition-colors active:text-neon';

type MobileMenuPanelProps = { open: boolean; onOpenChange: (open: boolean) => void };

export default function MobileMenuPanel({ open, onOpenChange }: MobileMenuPanelProps) {
  const close = () => onOpenChange(false);

  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Content
          aria-describedby={undefined}
          className="surface-dark fixed inset-0 z-overlay flex flex-col overflow-y-auto texture-carbon data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in lg:hidden"
        >
          <div className="sticky top-0 z-10 container-page flex h-(--mobile-header-height) shrink-0 items-center justify-between border-b border-line bg-void">
            <Primitive.Title className="type-mono-label text-neon">Menu</Primitive.Title>
            <Primitive.Close
              aria-label="Close menu"
              className="-mr-2 grid size-11 place-items-center rounded-pill transition-colors hover:text-neon"
            >
              <X className="size-6" aria-hidden />
            </Primitive.Close>
          </div>
          <nav aria-label="Mobile" className="container-page grow py-4">
            <Accordion type="single" collapsible>
              {DEPARTMENTS.map((department, index) => (
                <AccordionItem
                  key={department.slug}
                  value={department.slug}
                  className="animate-rise-in"
                  style={stagger(index)}
                >
                  <AccordionTrigger className="min-h-16 type-h2">{department.name}</AccordionTrigger>
                  <AccordionContent>
                    <ul className="grid sm:grid-cols-2">
                      {department.children.map((category) => {
                        const Icon = categoryIcon(category.slug);
                        return (
                          <li key={category.slug}>
                            <Link
                              href={categoryHref(department.slug, category.slug)}
                              onClick={close}
                              className="flex min-h-12 items-center gap-4 text-fg active:text-neon"
                            >
                              <Icon className="size-5 shrink-0 text-muted" aria-hidden />
                              {category.name}
                            </Link>
                          </li>
                        );
                      })}
                      <li>
                        <Link
                          href={categoryHref(department.slug)}
                          onClick={close}
                          className="flex min-h-12 items-center font-medium text-neon"
                        >
                          View all {department.name.toLowerCase()}
                        </Link>
                      </li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            <ul>
              {[...MAIN_LINKS, { label: 'Wishlist', href: '/wishlist' }].map((link, index) => (
                <li
                  key={link.href}
                  className="animate-rise-in border-b border-line"
                  style={stagger(index + DEPARTMENTS.length)}
                >
                  <Link href={link.href} onClick={close} className={bigLink}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div
            className="container-page flex animate-rise-in flex-wrap items-center gap-x-6 gap-y-2 pt-2 pb-[calc(24px+env(safe-area-inset-bottom))]"
            style={stagger(8)}
          >
            <a href={site.phone.href} className="py-3 type-h4">
              {site.phone.display}
            </a>
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 py-3 text-neon type-h4"
            >
              <BrandIcon name="whatsapp" className="size-5" /> WhatsApp
            </a>
            <ThemeToggle />
          </div>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
