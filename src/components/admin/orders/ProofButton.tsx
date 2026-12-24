'use client';

import { Expand } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTrigger } from '@/components/ui/dialog';

const ProofViewer = dynamic(() => import('./ProofViewer'), { ssr: false });

/** A thumbnail of the screenshot that opens the zoomable viewer. A PDF receipt opens in a new tab. */
export function ProofButton({ orderId, isPdf }: { orderId: string; isPdf: boolean }) {
  const [open, setOpen] = useState(false);
  const src = `/admin/files/payment/${orderId}`;

  if (isPdf)
    return (
      <Button asChild size="sm" variant="secondary" className="justify-self-start">
        <a href={src} target="_blank" rel="noopener">
          Open the receipt (PDF)
        </a>
      </Button>
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="group relative block w-full max-w-xs overflow-hidden rounded-card border border-line bg-carbon text-left focus-visible:border-accent-ink focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a private file streamed to staff */}
          <img src={src} alt="Payment screenshot" className="h-48 w-full object-contain" loading="lazy" />
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-pill bg-void/80 px-2 py-1 type-mono-label text-fg">
            <Expand aria-hidden className="size-3.5" /> Zoom
          </span>
        </button>
      </DialogTrigger>
      {open && <ProofViewer src={src} label="Payment screenshot" />}
    </Dialog>
  );
}
