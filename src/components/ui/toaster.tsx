'use client';

import { useEffect } from 'react';
import { Toaster as Sonner } from 'sonner';
import { toasterMounted } from '@/lib/toast';

/** Loaded by ToastArea. Sonner subscribes in its own effect, which runs before this one. */
export default function Toaster() {
  useEffect(() => toasterMounted(), []);
  return (
    <Sonner
      position="top-center"
      style={{ zIndex: 'var(--z-toast)' }}
      toastOptions={{
        classNames: {
          // An open drawer switches off clicks on the rest of the page; toasts must still work.
          toast:
            '!pointer-events-auto !rounded-card !border-line-strong !bg-raised !text-fg !shadow-overlay !font-body',
          description: '!text-muted',
          success: '[&_[data-icon]]:text-accent-ink',
          error: '[&_[data-icon]]:text-danger-ink',
          actionButton: '!rounded-pill !bg-neon !text-void',
        },
      }}
    />
  );
}
