import type { Fitment } from './fitment';

export type CardVariant = {
  id: string;
  name: string;
  sku: string;
  partNumber: string | null;
  price: number;
  compareAt: number | null;
  stock: number;
  lowStockAt: number;
};

/** Everything a product card, quick view, wishlist and compare table need. Safe to send to the browser. */
export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  brand: string | null;
  department: 'PARTS' | 'DECORATION';
  categoryName: string;
  condition: 'NEW' | 'USED';
  images: { url: string; alt: string }[];
  variants: CardVariant[];
  rating: { average: number; count: number } | null;
  isUniversal: boolean;
  /** For the car the page was shown for; null when no car is chosen. */
  fitment: Fitment | null;
  specs: { name: string; value: string }[];
};

export const defaultVariant = (card: Pick<ProductCard, 'variants'>) =>
  card.variants.find((variant) => variant.stock > 0) ?? card.variants[0]!;

export const lowestPrice = (card: Pick<ProductCard, 'variants'>) =>
  card.variants.reduce((low, variant) => (variant.price < low.price ? variant : low), card.variants[0]!);

/** True when the variants cost different amounts, so the card says "From". */
export const hasPriceRange = (card: Pick<ProductCard, 'variants'>) =>
  new Set(card.variants.map((variant) => variant.price)).size > 1;

export type StockState = 'in-stock' | 'low-stock' | 'out-of-stock';

export function stockState(variants: Pick<CardVariant, 'stock' | 'lowStockAt'>[]): StockState {
  const total = variants.reduce((sum, variant) => sum + Math.max(variant.stock, 0), 0);
  if (total <= 0) return 'out-of-stock';
  const lowAt = Math.max(...variants.map((variant) => variant.lowStockAt));
  return total <= lowAt ? 'low-stock' : 'in-stock';
}

export const stockLabel = (state: StockState, stock: number) =>
  state === 'low-stock' ? `Only ${stock} left` : state === 'in-stock' ? 'In stock' : 'Out of stock';

export const productHref = (slug: string) => `/product/${slug}`;
