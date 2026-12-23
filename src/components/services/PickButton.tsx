'use client';

import type { ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { chooseAndBook } from '@/stores/booking';

type Props = Omit<ComponentProps<typeof Button>, 'onClick' | 'type'> & {
  pick: { packageId?: string; offeringId?: string; vehicle?: string };
};

/** Fills in part of the booking form below and scrolls to it. */
export const PickButton = ({ pick, ...props }: Props) => (
  <Button type="button" onClick={() => chooseAndBook(pick)} {...props} />
);
