'use client';

import { Button } from '@/components/ui/button';
import { Dialog, SheetContent } from '@/components/ui/dialog';
import { FilterPanel } from './FilterPanel';

type Props = React.ComponentProps<typeof FilterPanel> & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** The bottom sheet itself. Loaded on first open by MobileFilters, so the dialog code stays out of the first load. */
export default function FilterSheet({ open, onOpenChange, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" title="Filters" className="lg:hidden">
        <FilterPanel {...props} />
        <Button onClick={() => onOpenChange(false)} className="sticky bottom-0 shrink-0">
          Show {props.facets.total === 1 ? '1 product' : 'results'}
        </Button>
      </SheetContent>
    </Dialog>
  );
}
