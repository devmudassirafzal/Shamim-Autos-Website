'use client';

import { useLinkStatus } from 'next/link';

/** A thin lime line while the product page loads. Must sit inside the card's Link. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left overflow-hidden bg-neon/30 transition-opacity duration-fast data-[pending=false]:opacity-0"
      data-pending={pending}
    >
      <span className="absolute inset-y-0 w-1/3 animate-shimmer bg-neon" />
    </span>
  );
}
