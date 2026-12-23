'use client';

import dynamic from 'next/dynamic';
import { useSyncExternalStore } from 'react';
import { subscribeToaster, toasterRequested } from '@/lib/toast';

const Toaster = dynamic(() => import('./toaster'), { ssr: false });

/** Mounts the toast area with the first toast, so sonner costs nothing until then. */
export function ToastArea() {
  const requested = useSyncExternalStore(subscribeToaster, toasterRequested, () => false);
  return requested ? <Toaster /> : null;
}
