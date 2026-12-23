import 'server-only';
import { cache } from 'react';
import { CITIES, type City } from '@/config/delivery';
import { getFitment } from '@/lib/fitment';
import { parseFilters } from '@/lib/shop-filters';
import type { Vehicle } from '@/lib/vehicle';
import type { Prisma } from '@/generated/prisma/client';
import { cardSelect, getCards, ratingsFor, toCard, toFitRows } from './catalogue';
import { db } from './db';
import { listingQuery } from './product-query';

const detailSelect = {
  ...cardSelect,
  description: true,
  videoUrl: true,
  isDemo: true,
  seoTitle: true,
  seoDescription: true,
  updatedAt: true,
  images: {
    orderBy: { sortOrder: 'asc' },
    select: { url: true, alt: true, width: true, height: true, variantId: true },
  },
  category: {
    select: { id: true, name: true, type: true, path: true, parent: { select: { name: true, path: true } } },
  },
  installService: { select: { name: true, slug: true, fromPricePaisa: true, isActive: true } },
  compatibility: {
    orderBy: [{ model: { make: { name: 'asc' } } }, { model: { name: 'asc' } }, { yearFrom: 'asc' }],
    select: {
      id: true,
      yearFrom: true,
      yearTo: true,
      note: true,
      model: { select: { name: true, slug: true, make: { select: { name: true, slug: true } } } },
      variant: { select: { name: true } },
    },
  },
} satisfies Prisma.ProductSelect;

/** A product for its page, or null when it is missing, hidden or deleted. */
export const getProduct = cache(async (slug: string, vehicle: Vehicle | null) => {
  const row = await db().product.findFirst({
    where: { slug, status: 'ACTIVE', deletedAt: null, variants: { some: { isActive: true } } },
    select: detailSelect,
  });
  if (!row) return null;
  const ratings = await ratingsFor([row.id]);
  const card = toCard(row, ratings.get(row.id) ?? null, vehicle);
  return {
    ...card,
    images: row.images,
    description: row.description,
    videoUrl: row.videoUrl,
    isDemo: row.isDemo,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    updatedAt: row.updatedAt,
    category: row.category,
    installService: row.installService?.isActive ? row.installService : null,
    compatibility: row.compatibility.map((item) => ({
      id: item.id,
      make: item.model.make.name,
      model: item.model.name,
      variant: item.variant?.name ?? null,
      yearFrom: item.yearFrom,
      yearTo: item.yearTo,
      note: item.note,
    })),
    fitRows: toFitRows(row.compatibility),
  };
});

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProduct>>>;

/** Fitment of a product for any car, used by the inline "Does it fit?" checker. */
export const fitmentFor = (product: Pick<ProductDetail, 'isUniversal' | 'fitRows'>, vehicle: Vehicle) =>
  getFitment({ isUniversal: product.isUniversal, compatibility: product.fitRows }, vehicle);

export type ReviewSummary = {
  average: number;
  count: number;
  /** Count of reviews per star, index 0 is one star. */
  stars: number[];
  reviews: {
    id: string;
    rating: number;
    title: string | null;
    body: string | null;
    author: string;
    verified: boolean;
    createdAt: Date;
    helpful: number;
    /** The shop's answer, if staff replied. */
    reply: string | null;
    images: { url: string; alt: string; width: number; height: number }[];
  }[];
};

export async function getReviews(productId: string): Promise<ReviewSummary> {
  const rows = await db().review.findMany({
    where: { productId, status: 'APPROVED' },
    orderBy: [{ votes: { _count: 'desc' } }, { createdAt: 'desc' }],
    take: 30,
    select: {
      id: true,
      rating: true,
      title: true,
      body: true,
      createdAt: true,
      orderItemId: true,
      reply: true,
      customer: { select: { name: true } },
      images: { orderBy: { sortOrder: 'asc' }, select: { url: true, alt: true, width: true, height: true } },
      _count: { select: { votes: true } },
    },
  });
  const stars = [0, 0, 0, 0, 0];
  for (const row of rows) stars[row.rating - 1]! += 1;
  const count = rows.length;
  return {
    count,
    average: count ? rows.reduce((sum, row) => sum + row.rating, 0) / count : 0,
    stars,
    reviews: rows.map((row) => ({
      id: row.id,
      rating: row.rating,
      title: row.title,
      body: row.body,
      // First name and initial only.
      author: shortName(row.customer.name),
      verified: row.orderItemId !== null,
      createdAt: row.createdAt,
      helpful: row._count.votes,
      reply: row.reply,
      images: row.images,
    })),
  };
}

const shortName = (name: string) => {
  const [first, last] = name.trim().split(/\s+/);
  if (!first) return 'Customer';
  return last && !/^\d+$/.test(last) ? `${first} ${last[0]}.` : name.trim();
};

/** Popular products in a category, ranked for the car. Skips `excludeIds`. */
export async function categoryPicks(
  categoryPath: string,
  vehicle: Vehicle | null,
  excludeIds: string[],
  take = 8,
) {
  const scope = { filters: { ...parseFilters({}), vehicle }, categoryPath, vehicle };
  const rows = await db().$queryRaw<{ id: string }[]>(listingQuery(scope, take + excludeIds.length));
  return getCards(
    rows
      .map((row) => row.id)
      .filter((id) => !excludeIds.includes(id))
      .slice(0, take),
    vehicle,
  );
}

/**
 * The products staff picked in the admin first, then the same category, topped up from the parent category
 * when the category is small.
 */
export async function relatedProducts(product: ProductDetail, vehicle: Vehicle | null) {
  const picked = await db().productRelation.findMany({
    where: { productId: product.id },
    orderBy: { sortOrder: 'asc' },
    take: 8,
    select: { relatedId: true },
  });
  const chosen = await getCards(
    picked.map((row) => row.relatedId),
    vehicle,
  );
  if (chosen.length >= 4) return chosen;
  const own = [
    ...chosen,
    ...(await categoryPicks(
      product.category.path,
      vehicle,
      [product.id, ...chosen.map((card) => card.id)],
      8 - chosen.length,
    )),
  ];
  if (own.length >= 4 || !product.category.parent) return own;
  const more = await categoryPicks(
    product.category.parent.path,
    vehicle,
    [product.id, ...own.map((card) => card.id)],
    8 - own.length,
  );
  return [...own, ...more];
}

/** Decoration from other categories that goes with this piece. Empty for spare parts. */
export async function completeTheLook(product: ProductDetail, vehicle: Vehicle | null) {
  if (product.department !== 'DECORATION') return [];
  const picks = await categoryPicks('decoration', vehicle, [product.id], 16);
  return picks.filter((card) => card.categoryName !== product.category.name).slice(0, 8);
}

export type DeliveryEstimate = { minDays: number; maxDays: number };

/** Delivery days by the fastest rate for every city in the city list, from the shipping zones. Cities with no zone use the default zone. */
export const getDeliveryEstimates = cache(async (): Promise<Partial<Record<City, DeliveryEstimate>>> => {
  const zones = await db().shippingZone.findMany({
    where: { isActive: true },
    select: {
      cities: true,
      isDefault: true,
      rates: { where: { isActive: true }, select: { minDays: true, maxDays: true } },
    },
  });
  const days = (rates: { minDays: number; maxDays: number }[]) =>
    rates.length
      ? {
          minDays: Math.min(...rates.map((rate) => rate.minDays)),
          maxDays: Math.min(...rates.map((rate) => rate.maxDays)),
        }
      : null;
  const fallback = zones.find((zone) => zone.isDefault);
  const result: Partial<Record<City, DeliveryEstimate>> = {};
  for (const city of CITIES) {
    const zone =
      zones.find((item) => item.cities.some((name) => name.toLowerCase() === city.toLowerCase())) ?? fallback;
    const estimate = zone && days(zone.rates);
    if (estimate) result[city] = estimate;
  }
  return result;
});
