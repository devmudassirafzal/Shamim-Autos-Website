'use client';

import { type ReactNode, useCallback, useState } from 'react';

/**
 * Sticky bar that shrinks after scrolling. The bar itself keeps its height, so nothing on the
 * page shifts: the background scales and the content slides up, both with transform only.
 */
export function HeaderFrame({ children }: { children: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);

  const sentinel = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setScrolled(!entry!.isIntersecting));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={sentinel} aria-hidden className="absolute top-14 h-px w-px" />
      <header
        data-scrolled={scrolled || undefined}
        className="surface-dark group/header pointer-events-none sticky top-0 z-header h-(--mobile-header-height) !bg-transparent lg:h-(--header-height)"
      >
        <div
          aria-hidden
          className="pointer-events-auto absolute inset-0 origin-top bg-void transition-[transform,opacity] duration-slow ease-out-expo group-data-scrolled/header:scale-y-[0.85] group-data-scrolled/header:opacity-0"
        />
        <div
          aria-hidden
          className="absolute inset-0 origin-top bg-carbon/90 opacity-0 backdrop-blur-lg transition-[transform,opacity] duration-slow ease-out-expo group-data-scrolled/header:scale-y-[0.85] group-data-scrolled/header:opacity-100"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 top-[85%] h-px bg-neon opacity-0 transition-opacity duration-slow ease-out-expo group-data-scrolled/header:opacity-80"
        />
        <div className="pointer-events-auto relative container-page flex h-full items-center justify-between gap-4 transition-transform duration-slow ease-out-expo group-data-scrolled/header:-translate-y-[7.5%]">
          {children}
        </div>
      </header>
    </>
  );
}
