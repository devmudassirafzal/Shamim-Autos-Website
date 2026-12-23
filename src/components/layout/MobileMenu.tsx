'use client';

import { Menu } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';

// Loads on the first tap, so it costs nothing on pages where it is never opened.
const MobileMenuPanel = dynamic(() => import('./MobileMenuPanel'), { ssr: false });

export function MobileMenu() {
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) button.current?.focus();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setRequested(true);
          setOpen(true);
        }}
        className="-mr-2 grid size-11 place-items-center rounded-pill text-fg transition-colors hover:text-neon lg:hidden"
      >
        <Menu className="size-6" aria-hidden />
      </button>
      {requested && <MobileMenuPanel open={open} onOpenChange={onOpenChange} />}
    </>
  );
}
