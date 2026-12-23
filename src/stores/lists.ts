import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Product lists kept in the browser. Only ids are stored; names and prices always come from the server.

type IdList = { ids: string[] };

export const COMPARE_LIMIT = 4;

export const useWishlist = create<IdList & { toggle: (id: string) => boolean }>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const added = !get().ids.includes(id);
        set(({ ids }) => ({ ids: added ? [id, ...ids] : ids.filter((item) => item !== id) }));
        return added;
      },
    }),
    { name: 'sa-wishlist' },
  ),
);

export const useCompare = create<
  IdList & { toggle: (id: string) => 'added' | 'removed' | 'full'; clear: () => void }
>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const { ids } = get();
        if (ids.includes(id)) {
          set({ ids: ids.filter((item) => item !== id) });
          return 'removed';
        }
        if (ids.length >= COMPARE_LIMIT) return 'full';
        set({ ids: [...ids, id] });
        return 'added';
      },
      clear: () => set({ ids: [] }),
    }),
    { name: 'sa-compare' },
  ),
);

export const useRecentlyViewed = create<IdList & { add: (id: string) => void }>()(
  persist(
    (set) => ({
      ids: [],
      add: (id) => set(({ ids }) => ({ ids: [id, ...ids.filter((item) => item !== id)].slice(0, 12) })),
    }),
    { name: 'sa-recent' },
  ),
);

export const useRecentSearches = create<{
  terms: string[];
  add: (term: string) => void;
  clear: () => void;
}>()(
  persist(
    (set) => ({
      terms: [],
      add: (term) =>
        set(({ terms }) => {
          const clean = term.trim().slice(0, 100);
          if (!clean) return { terms };
          const rest = terms.filter((item) => item.toLowerCase() !== clean.toLowerCase());
          return { terms: [clean, ...rest].slice(0, 6) };
        }),
      clear: () => set({ terms: [] }),
    }),
    { name: 'sa-recent-searches' },
  ),
);
