import { useSyncExternalStore } from 'react';

// The city picked on a product page, in the cart or at checkout, remembered in this browser.
const KEY = 'sa-city';
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function save(city: string) {
  localStorage.setItem(KEY, city);
  for (const listener of listeners) listener();
}

/** Null on the server and until a city has been picked. */
export function useDeliveryCity() {
  const city = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY),
    () => null,
  );
  return [city, save] as const;
}
