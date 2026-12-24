'use client';

import { useEffect, useRef } from 'react';

/**
 * The hero's background loop. Loaded only on large screens, without reduced motion or Save-Data; everyone
 * else sees the poster.
 */
export function HeroVideo({ src }: { src: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const wide = window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)');
    const element = video.current;
    if (saveData || !wide.matches || !element) return;
    element.src = src;
    void element.play().catch(() => undefined);
  }, [src]);
  return (
    <video
      ref={video}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      tabIndex={-1}
      className="absolute inset-0 -z-10 hidden size-full object-cover opacity-40 lg:block"
    />
  );
}
