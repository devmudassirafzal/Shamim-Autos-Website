'use client';

import { useEffect, useRef } from 'react';

/**
 * A muted loop that plays while the pointer is over the card, on desktops only. It is not loaded at all on
 * touch screens, with reduced motion or with Save-Data turned on.
 */
export function HoverVideo({ src }: { src: string }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const fine = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    );
    if (saveData || !fine.matches) return;
    const card = video.current?.closest('[data-hover-card]');
    if (!card) return;
    const play = () => {
      const element = video.current;
      if (!element) return;
      // The file is fetched on the first hover, never before.
      if (!element.src) element.src = src;
      void element.play().catch(() => undefined);
    };
    const pause = () => video.current?.pause();
    card.addEventListener('pointerenter', play);
    card.addEventListener('pointerleave', pause);
    card.addEventListener('focusin', play);
    card.addEventListener('focusout', pause);
    return () => {
      card.removeEventListener('pointerenter', play);
      card.removeEventListener('pointerleave', pause);
      card.removeEventListener('focusin', play);
      card.removeEventListener('focusout', pause);
    };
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
      className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-slow group-focus-within:opacity-100 group-hover:opacity-100"
    />
  );
}
