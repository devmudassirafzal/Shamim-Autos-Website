import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** False on the server and the first client render, so values saved in the browser never cause a mismatch. */
export const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
