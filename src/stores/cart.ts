import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Only ids and quantities. Prices and stock always come from the server. */
export type CartLine = { variantId: string; quantity: number };

type CartStore = {
  lines: CartLine[];
  coupon: string;
  setQuantity: (variantId: string, quantity: number) => void;
  /** Adds to what is already in the cart, never past `max` (the stock). Returns the new quantity. */
  addItem: (variantId: string, quantity: number, max: number) => number;
  setLines: (lines: CartLine[]) => void;
  setCoupon: (coupon: string) => void;
  clear: () => void;
};

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      lines: [],
      coupon: '',
      addItem: (variantId, quantity, max) => {
        const current = get().lines.find((line) => line.variantId === variantId)?.quantity ?? 0;
        const next = Math.min(current + quantity, max);
        get().setQuantity(variantId, next);
        return next;
      },
      setQuantity: (variantId, quantity) =>
        set(({ lines }) => {
          if (quantity <= 0) return { lines: lines.filter((line) => line.variantId !== variantId) };
          const exists = lines.some((line) => line.variantId === variantId);
          return {
            lines: exists
              ? lines.map((line) => (line.variantId === variantId ? { variantId, quantity } : line))
              : [...lines, { variantId, quantity }],
          };
        }),
      setLines: (lines) => set({ lines }),
      setCoupon: (coupon) => set({ coupon: coupon.trim().toUpperCase().slice(0, 40) }),
      clear: () => set({ lines: [], coupon: '' }),
    }),
    { name: 'sa-cart' },
  ),
);

export const cartCount = ({ lines }: Pick<CartStore, 'lines'>) =>
  lines.reduce((total, line) => total + line.quantity, 0);

export const useCartDrawer = create<{ open: boolean; setOpen: (open: boolean) => void }>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
