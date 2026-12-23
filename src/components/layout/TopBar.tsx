'use client';

import { X } from 'lucide-react';
import { site } from '@/config/site';
import { hideTopBar } from '@/lib/preferences';

export function TopBar() {
  return (
    <section aria-label="Shop notice" className="surface-dark top-bar border-b border-line !bg-carbon">
      <div className="container-page flex min-h-10 items-center justify-between gap-2">
        <p className="flex grow items-center justify-center gap-x-3 font-mono text-[0.6875rem] text-muted md:text-xs">
          <span className="max-lg:hidden">Delivery all over Pakistan</span>
          <span aria-hidden className="text-neon max-lg:hidden">
            ·
          </span>
          <span className="max-sm:hidden">Cash on Delivery</span>
          <span className="sm:hidden">COD all over Pakistan</span>
          <span aria-hidden className="text-neon">
            ·
          </span>
          <a href={site.phone.href} className="py-2 text-fg transition-colors hover:text-neon">
            <span className="max-sm:hidden">Call/WhatsApp </span>
            {site.phone.display}
          </a>
        </p>
        <button
          type="button"
          onClick={hideTopBar}
          aria-label="Hide this message"
          className="-mr-2 grid size-10 shrink-0 place-items-center rounded-pill text-muted transition-colors hover:text-fg"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </section>
  );
}
