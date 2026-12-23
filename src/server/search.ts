import 'server-only';
import { VEHICLES } from '@/config/vehicles';
import { lowestPrice, stockState } from '@/lib/product';
import { parseFilters } from '@/lib/shop-filters';
import { slugify } from '@/lib/utils';
import type { Vehicle } from '@/lib/vehicle';
import { getCards } from './catalogue';
import { db } from './db';
import { listingQuery, searchTokens } from './product-query';

export type QuickResults = {
  products: {
    id: string;
    slug: string;
    name: string;
    brand: string | null;
    partNumber: string | null;
    image: string | null;
    price: number;
    stock: 'in-stock' | 'low-stock' | 'out-of-stock';
  }[];
  categories: { name: string; path: string; parent: string | null }[];
  vehicles: { label: string; href: string }[];
};

/** The instant results in the search box: a few products, categories and cars. */
export async function quickSearch(q: string, vehicle: Vehicle | null): Promise<QuickResults> {
  const query = q.trim().slice(0, 100);
  if (query.length < 2) return { products: [], categories: [], vehicles: [] };

  const filters = { ...parseFilters({ q: query }, { search: true }), vehicle, allParts: true };
  const [rows, categories] = await Promise.all([
    db().$queryRaw<{ id: string }[]>(listingQuery({ filters, categoryPath: null, vehicle }, 6)),
    matchCategories(query),
  ]);
  const cards = await getCards(
    rows.map((row) => row.id),
    vehicle,
  );

  return {
    products: cards.map((card) => {
      const variant = card.variants.find((item) => item.partNumber) ?? card.variants[0]!;
      return {
        id: card.id,
        slug: card.slug,
        name: card.name,
        brand: card.brand,
        partNumber: variant.partNumber,
        image: card.images[0]?.url ?? null,
        price: lowestPrice(card).price,
        stock: stockState(card.variants),
      };
    }),
    categories,
    vehicles: matchVehicles(query),
  };
}

async function matchCategories(q: string) {
  const { required } = searchTokens(q);
  if (!required.length) return [];
  const rows = await db().$queryRaw<{ name: string; path: string; parent: string | null }[]>`
    SELECT c."name", c."path", parent."name" AS "parent"
    FROM "Category" c LEFT JOIN "Category" parent ON parent."id" = c."parentId"
    WHERE c."isActive"
      AND (lower(c."name") LIKE ${`%${q.toLowerCase()}%`} OR word_similarity(${q.toLowerCase()}, lower(c."name")) >= 0.5)
    ORDER BY word_similarity(${q.toLowerCase()}, lower(c."name")) DESC, c."sortOrder"
    LIMIT 4`;
  return rows;
}

/** "corolla", "suzuki cultus 2018" or "civic 2020" become links to the parts for that car. */
export function matchVehicles(q: string) {
  const words = q
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const year = words.map(Number).find((word) => word >= 1950 && word <= 2100);
  const text = words.filter((word) => !/^\d+$/.test(word));
  if (!text.length) return [];
  const results: { label: string; href: string }[] = [];
  for (const make of VEHICLES) {
    for (const model of make.models) {
      const names = `${make.name} ${model.name}`.toLowerCase();
      const modelWords = model.name.toLowerCase().split(/\s+/);
      const hits =
        text.every((word) => names.includes(word)) &&
        text.some((word) => modelWords.some((part) => part.startsWith(word)));
      if (!hits) continue;
      const fitsYear = year && year >= model.from && year <= (model.to ?? new Date().getFullYear() + 1);
      // With a year the shop can filter for the car; without one, search lists everything made for the model.
      const href = fitsYear
        ? `/shop?${new URLSearchParams({ make: slugify(make.name), model: slugify(model.name), year: String(year) })}`
        : `/search?${new URLSearchParams({ q: `${make.name} ${model.name}` })}`;
      results.push({ label: `${make.name} ${model.name}${fitsYear ? ` ${year}` : ''}`, href });
    }
  }
  return results.slice(0, 3);
}
