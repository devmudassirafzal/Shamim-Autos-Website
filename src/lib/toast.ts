import type { ExternalToast } from 'sonner';

/*
 * Toasts without loading sonner up front. The toast area mounts on the first
 * toast, and each toast waits until it is mounted so none get lost.
 * Use `toast` from here, never from 'sonner' directly.
 */

let wanted = false;
const listeners = new Set<() => void>();
let markMounted: () => void = () => {};
const mounted = new Promise<void>((resolve) => {
  markMounted = resolve;
});

export function requestToaster() {
  if (wanted) return;
  wanted = true;
  for (const listener of listeners) listener();
}

export function subscribeToaster(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const toasterRequested = () => wanted;

/** Called by the toast area after sonner has subscribed. */
export function toasterMounted() {
  markMounted();
}

async function show(kind: 'success' | 'error', message: string, data?: ExternalToast) {
  requestToaster();
  const [{ toast: sonner }] = await Promise.all([import('sonner'), mounted]);
  sonner[kind](message, data);
}

export const toast = {
  success: (message: string, data?: ExternalToast) => void show('success', message, data),
  error: (message: string, data?: ExternalToast) => void show('error', message, data),
};
