import { resolveVehicle, type Vehicle, vehicleLabel, vehicleParams } from './vehicle';

export const SORTS = {
  relevance: 'Best match',
  popular: 'Popular',
  newest: 'Newest',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
} as const;
export type Sort = keyof typeof SORTS;

export const PAGE_SIZE = 12;
/** "Load more" stops here; past it, filters are the better way to narrow down. */
export const MAX_PAGE = 40;

export type ShopFilters = {
  q: string;
  /** Category path below /shop. Only read from the URL on the search page; shop pages use the address. */
  category: string | null;
  brands: string[];
  condition: 'new' | 'used' | null;
  /** Whole rupees. */
  minPrice: number | null;
  maxPrice: number | null;
  inStock: boolean;
  onSale: boolean;
  sort: Sort;
  view: 'grid' | 'list';
  page: number;
  /** Car named in the URL. */
  vehicle: Vehicle | null;
  /** The customer asked to see everything, not only parts that fit their car. */
  allParts: boolean;
};

export type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() ?? '';

const wholeNumber = (value: string, max: number) => {
  if (!/^\d{1,9}$/.test(value)) return null;
  return Math.min(Number(value), max);
};

const slugList = (value: string) =>
  [...new Set(value.split(',').map((item) => item.trim().toLowerCase()))]
    .filter((item) => /^[a-z0-9-]{1,60}$/.test(item))
    .slice(0, 20)
    .sort(); // One order, so the same filters always give the same address.

/** Reads filters from the URL. Anything malformed is ignored rather than causing an error. */
export function parseFilters(params: SearchParams, { search = false } = {}): ShopFilters {
  const q = first(params.q).slice(0, 100);
  const defaultSort: Sort = search && q ? 'relevance' : 'popular';
  const sort = first(params.sort);
  const condition = first(params.condition);
  const category = first(params.category);
  let minPrice = wholeNumber(first(params.min), 10_000_000);
  let maxPrice = wholeNumber(first(params.max), 10_000_000);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice)
    [minPrice, maxPrice] = [maxPrice, minPrice];

  return {
    q,
    category: search && /^[a-z0-9-]+(\/[a-z0-9-]+){0,2}$/.test(category) ? category : null,
    brands: slugList(first(params.brand)),
    condition: condition === 'new' || condition === 'used' ? condition : null,
    minPrice,
    maxPrice,
    inStock: first(params.stock) === '1',
    onSale: first(params.sale) === '1',
    sort: sort in SORTS && (sort !== 'relevance' || q) ? (sort as Sort) : defaultSort,
    view: first(params.view) === 'list' ? 'list' : 'grid',
    page: Math.min(Math.max(wholeNumber(first(params.page), MAX_PAGE) ?? 1, 1), MAX_PAGE),
    vehicle: resolveVehicle({
      make: first(params.make),
      model: first(params.model),
      year: first(params.year),
      variant: first(params.variant) || null,
    }),
    allParts: first(params.fit) === 'all',
  };
}

/** Writes filters back to URL parameters, leaving out defaults so links stay short. */
export function filtersToParams(filters: ShopFilters, { search = false } = {}): URLSearchParams {
  const params = new URLSearchParams();
  const defaultSort: Sort = search && filters.q ? 'relevance' : 'popular';
  if (filters.q) params.set('q', filters.q);
  if (search && filters.category) params.set('category', filters.category);
  if (filters.vehicle)
    for (const [key, value] of Object.entries(vehicleParams(filters.vehicle))) params.set(key, value);
  if (filters.allParts) params.set('fit', 'all');
  if (filters.brands.length) params.set('brand', [...filters.brands].sort().join(','));
  if (filters.condition) params.set('condition', filters.condition);
  if (filters.minPrice !== null) params.set('min', String(filters.minPrice));
  if (filters.maxPrice !== null) params.set('max', String(filters.maxPrice));
  if (filters.inStock) params.set('stock', '1');
  if (filters.onSale) params.set('sale', '1');
  if (filters.sort !== defaultSort) params.set('sort', filters.sort);
  if (filters.view === 'list') params.set('view', 'list');
  if (filters.page > 1) params.set('page', String(filters.page));
  return params;
}

/** A link to `path` with the filters changed. Any change other than the page starts again at page 1. */
export function filterHref(
  path: string,
  filters: ShopFilters,
  patch: Partial<ShopFilters>,
  options = { search: false },
) {
  const next = { ...filters, page: 1, ...patch };
  const query = filtersToParams(next, options).toString();
  return query ? `${path}?${query}` : path;
}

export type Chip = { key: string; label: string; patch: Partial<ShopFilters> };

const rupees = (value: number) => `Rs ${value.toLocaleString('en-US')}`;

/** The active filters as removable chips. The car is shown in its own banner, not here. */
export function filterChips(filters: ShopFilters, brandNames: Record<string, string> = {}): Chip[] {
  const chips: Chip[] = [];
  if (filters.q) chips.push({ key: 'q', label: `“${filters.q}”`, patch: { q: '' } });
  for (const brand of filters.brands)
    chips.push({
      key: `brand-${brand}`,
      label: brandNames[brand] ?? brand,
      patch: { brands: filters.brands.filter((item) => item !== brand) },
    });
  if (filters.condition)
    chips.push({
      key: 'condition',
      label: filters.condition === 'new' ? 'New' : 'Used or reconditioned',
      patch: { condition: null },
    });
  if (filters.minPrice !== null || filters.maxPrice !== null) {
    const { minPrice: min, maxPrice: max } = filters;
    const label =
      min !== null && max !== null
        ? `${rupees(min)} to ${rupees(max)}`
        : min !== null
          ? `From ${rupees(min)}`
          : `Up to ${rupees(max!)}`;
    chips.push({ key: 'price', label, patch: { minPrice: null, maxPrice: null } });
  }
  if (filters.inStock) chips.push({ key: 'stock', label: 'In stock', patch: { inStock: false } });
  if (filters.onSale) chips.push({ key: 'sale', label: 'On sale', patch: { onSale: false } });
  return chips;
}

/** The WhatsApp message for an empty result, so the shop knows exactly what was searched. */
export function noResultsMessage(
  filters: ShopFilters,
  categoryName: string | null,
  vehicle: Vehicle | null,
  brandNames: Record<string, string> = {},
) {
  const parts = [
    categoryName,
    vehicle && `for my ${vehicleLabel(vehicle)}`,
    ...filterChips(filters, brandNames).map((chip) => chip.label),
  ].filter(Boolean);
  return `Hi Shamim Autos, I couldn't find what I need on your website. I'm looking for: ${parts.join(', ') || 'a part'}. Can you help?`;
}
