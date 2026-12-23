'use client';

import { SlidersHorizontal } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { FilterPanel } from './FilterPanel';

const loadSheet = () => import('./FilterSheet');
const FilterSheet = dynamic(loadSheet, { ssr: false });

type Props = React.ComponentProps<typeof FilterPanel> & { activeCount: number };

/** The same filters in a bottom sheet, for phones and tablets. Results update behind it. */
export function MobileFilters({ activeCount, ...props }: Props) {
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className="h-11 lg:hidden"
        aria-haspopup="dialog"
        aria-expanded={open}
        // Start loading the sheet on touch, so it is usually ready by the time the tap ends.
        onPointerDown={() => void loadSheet()}
        onClick={() => {
          setUsed(true);
          setOpen(true);
        }}
      >
        <SlidersHorizontal aria-hidden />
        Filters
        {activeCount > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-pill bg-neon px-1 font-mono text-xs text-void">
            {activeCount}
          </span>
        )}
      </Button>
      {used && <FilterSheet {...props} open={open} onOpenChange={setOpen} />}
    </>
  );
}
