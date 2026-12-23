'use client';

import { create } from 'zustand';

type Pick = { packageId?: string; offeringId?: string; vehicle?: string };

type BookingPick = Pick & {
  /** Goes up on every pick, so the form applies the same pick twice in a row too. */
  count: number;
  pick: (pick: Pick) => void;
};

/** A package card, the Oil Finder or a service row tells the booking form below what was chosen. */
export const useBookingPick = create<BookingPick>()((set) => ({
  count: 0,
  pick: (pick) => set((state) => ({ ...pick, count: state.count + 1 })),
}));

/** Picks, then brings the booking form into view and puts the cursor in it. */
export function chooseAndBook(pick: Pick, formId = 'book') {
  useBookingPick.getState().pick(pick);
  const form = document.getElementById(formId);
  if (!form) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  form.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  form
    .querySelector<HTMLElement>('input:not([type=hidden]), select, textarea')
    ?.focus({ preventScroll: true });
}
