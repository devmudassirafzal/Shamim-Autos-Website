'use client';

import { usePathname } from 'next/navigation';
import { BrandIcon } from '@/components/brand/BrandIcon';
import { whatsappLink } from '@/config/site';
import { cn } from '@/lib/utils';

export function WhatsAppFloat() {
  // On a phone it would cover the checkout form and its button.
  const inForm = usePathname() === '/checkout';
  return (
    <aside aria-label="Quick help" className={cn(inForm && 'max-lg:hidden')}>
      <a
        href={whatsappLink()}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with us on WhatsApp"
        className="fixed right-4 bottom-[calc(var(--mobile-nav-height)+16px+env(safe-area-inset-bottom))] z-float grid size-14 place-items-center rounded-pill bg-neon text-void shadow-overlay transition-transform duration-base ease-out-expo hover:scale-105 active:scale-95 lg:right-6 lg:bottom-6"
      >
        <span aria-hidden className="absolute inset-0 -z-10 animate-pulse-ring rounded-pill bg-neon" />
        <BrandIcon name="whatsapp" className="size-7" />
      </a>
    </aside>
  );
}
