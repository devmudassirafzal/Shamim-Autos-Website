// Builds the SQL behind the shop, category and search pages.
// Pure: it never touches the database, so unit tests can check it directly.
import { Prisma } from '@/generated/prisma/client';
import { rupees } from '@/lib/money';
import type { ShopFilters } from '@/lib/shop-filters';
import { slugify } from '@/lib/utils';
import type { Vehicle } from '@/lib/vehicle';

const CURRENT_YEAR = new Date().getFullYear();

/**
 * Splits a search into words. Model years are optional when there are other
 * words, so "corolla 2018 brake pads" still finds pads listed for 2014 onwards.
 */
export function searchTokens(q: string): { required: string[]; optional: string[] } {
  const words = [
    ...new Set(
      q
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean),
    ),
  ].slice(0, 8);
  const isYear = (word: string) =>
    /^\d{4}$/.test(word) && Number(word) >= 1950 && Number(word) <= CURRENT_YEAR + 1;
  const years = words.filter(isYear);
  const rest = words.filter((word) => !isYear(word));
  return rest.length ? { required: rest, optional: years } : { required: years, optional: [] };
}

/**
 * Similarity a misspelt word needs to count as a match (pg_trgm word_similarity, 0 to 1).
 * Four-letter words have few trigrams, so one wrong letter costs more: "brke" scores 0.4.
 */
export const typoThreshold = (token: string) => (token.length === 4 ? 0.4 : 0.5);

function tokenMatch(token: string) {
  const contains = Prisma.sql`p."searchText" LIKE ${`%${token}%`}`;
  // Short words, numbers and codes must match exactly: "0014" should not find "0015".
  if (token.length < 4 || /\d/.test(token)) return contains;
  return Prisma.sql`(${contains} OR word_similarity(${token}, p."searchText") >= ${typoThreshold(token)})`;
}

export function searchCondition(q: string) {
  const { required } = searchTokens(q);
  if (!required.length) return null;
  const allWords = Prisma.join(required.map(tokenMatch), ' AND ');
  const words = Prisma.sql`to_tsvector('english', p."searchText") @@ plainto_tsquery('english', ${q})`;
  return Prisma.sql`(${words} OR (${allWords}))`;
}

/** The car is on the product's list. `variant` is checked only when both sides name one. */
export function strictFit(vehicle: Vehicle) {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM "ProductCompatibility" pc
    JOIN "VehicleModel" m ON m."id" = pc."modelId"
    JOIN "VehicleMake" mk ON mk."id" = m."makeId"
    LEFT JOIN "VehicleVariant" vv ON vv."id" = pc."vehicleVariantId"
    WHERE pc."productId" = p."id"
      AND mk."slug" = ${slugify(vehicle.make)} AND m."slug" = ${slugify(vehicle.model)}
      AND pc."yearFrom" <= ${vehicle.year} AND (pc."yearTo" IS NULL OR pc."yearTo" >= ${vehicle.year})
      AND (pc."vehicleVariantId" IS NULL OR vv."name" = ${vehicle.variant ?? null}))`;
}

/**
 * Everything that might fit: listed for the car, universal, or without a list
 * (those show "Check fitment"). Products listed only for other cars are hidden.
 */
export function mightFit(vehicle: Vehicle) {
  const sameModelAnyVariant = Prisma.sql`EXISTS (
    SELECT 1 FROM "ProductCompatibility" pc
    JOIN "VehicleModel" m ON m."id" = pc."modelId"
    JOIN "VehicleMake" mk ON mk."id" = m."makeId"
    WHERE pc."productId" = p."id"
      AND mk."slug" = ${slugify(vehicle.make)} AND m."slug" = ${slugify(vehicle.model)}
      AND pc."yearFrom" <= ${vehicle.year} AND (pc."yearTo" IS NULL OR pc."yearTo" >= ${vehicle.year}))`;
  return Prisma.sql`(p."isUniversal"
    OR NOT EXISTS (SELECT 1 FROM "ProductCompatibility" pc WHERE pc."productId" = p."id")
    OR ${vehicle.variant ? strictFit(vehicle) : sameModelAnyVariant})`;
}

export type QueryScope = {
  filters: ShopFilters;
  /** Category path the page is showing, if any. */
  categoryPath: string | null;
  /** The car used for filtering and ordering: from the URL, else the customer's own. */
  vehicle: Vehicle | null;
};

/** Conditions that decide what is in the listing at all. Facets are counted inside these. */
export function scopeConditions({ filters, categoryPath, vehicle }: QueryScope): Prisma.Sql[] {
  const conditions = [Prisma.sql`p."status" = 'ACTIVE'`, Prisma.sql`p."deletedAt" IS NULL`];
  if (categoryPath)
    conditions.push(Prisma.sql`(c."path" = ${categoryPath} OR c."path" LIKE ${`${categoryPath}/%`})`);
  const search = filters.q ? searchCondition(filters.q) : null;
  if (search) conditions.push(search);
  if (vehicle && !filters.allParts) conditions.push(mightFit(vehicle));
  return conditions;
}

/** The narrowing filters from the sidebar. */
export function refineConditions(filters: ShopFilters): Prisma.Sql[] {
  const conditions: Prisma.Sql[] = [];
  if (filters.brands.length) conditions.push(Prisma.sql`b."slug" IN (${Prisma.join(filters.brands)})`);
  if (filters.condition)
    conditions.push(
      Prisma.sql`p."condition" = ${filters.condition === 'new' ? 'NEW' : 'USED'}::"ProductCondition"`,
    );
  if (filters.minPrice !== null) conditions.push(Prisma.sql`o.price >= ${rupees(filters.minPrice)}`);
  if (filters.maxPrice !== null) conditions.push(Prisma.sql`o.price <= ${rupees(filters.maxPrice)}`);
  if (filters.inStock) conditions.push(Prisma.sql`o.in_stock`);
  if (filters.onSale) conditions.push(Prisma.sql`o.on_sale`);
  return conditions;
}

/** Products with their cheapest active variant's price. Products without an active variant are left out. */
const FROM = Prisma.sql`
  FROM "Product" p
  JOIN "Category" c ON c."id" = p."categoryId"
  LEFT JOIN "Brand" b ON b."id" = p."brandId"
  JOIN LATERAL (
    SELECT min(v."pricePaisa") AS price,
           bool_or(v."stock" > 0) AS in_stock,
           bool_or(v."compareAtPaisa" > v."pricePaisa") AS on_sale
    FROM "ProductVariant" v WHERE v."productId" = p."id" AND v."isActive"
  ) o ON o.price IS NOT NULL`;

const where = (conditions: Prisma.Sql[]) => Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;

function orderBy(scope: QueryScope) {
  const { filters, vehicle } = scope;
  // Listed for the car first, then universal, then the rest.
  const fitRank = vehicle
    ? Prisma.sql`CASE WHEN ${strictFit(vehicle)} THEN 0 WHEN p."isUniversal" THEN 1 ELSE 2 END`
    : Prisma.sql`NULL::int`; // A bare 0 would mean "the first column".
  switch (filters.sort) {
    case 'relevance': {
      const normalised = filters.q.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
      const { required } = searchTokens(filters.q);
      const closeness = required.length
        ? Prisma.join(
            required.map((token) => Prisma.sql`word_similarity(${token}, p."searchText")`),
            ' + ',
          )
        : Prisma.sql`0::real`;
      return Prisma.sql`ORDER BY
        (EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p."id"
           AND lower(regexp_replace(coalesce(v."partNumber", '') || ' ' || v."sku", '[^[:alnum:] ]', '', 'g')) LIKE ${`%${normalised}%`})) DESC,
        ${closeness} DESC,
        ts_rank(to_tsvector('english', p."searchText"), plainto_tsquery('english', ${filters.q}))
          + similarity(lower(p."name"), ${filters.q.toLowerCase()}) DESC,
        ${fitRank}, p."soldCount" DESC, p."id"`;
    }
    case 'newest':
      return Prisma.sql`ORDER BY p."createdAt" DESC, p."id"`;
    case 'price-asc':
      return Prisma.sql`ORDER BY o.price ASC, p."id"`;
    case 'price-desc':
      return Prisma.sql`ORDER BY o.price DESC, p."id"`;
    default:
      return Prisma.sql`ORDER BY ${fitRank}, p."isFeatured" DESC, p."soldCount" DESC, p."createdAt" DESC, p."id"`;
  }
}

/** Ids of everything up to the current page ("Load more" shows pages 1 to N), plus the total. */
export function listingQuery(scope: QueryScope, pageSize: number) {
  const conditions = [...scopeConditions(scope), ...refineConditions(scope.filters)];
  return Prisma.sql`SELECT p."id", count(*) OVER()::int AS total
    ${FROM} ${where(conditions)} ${orderBy(scope)}
    LIMIT ${scope.filters.page * pageSize}`;
}

/** Brands with counts, and the price range, inside the current scope. */
export function brandFacetQuery(scope: QueryScope) {
  return Prisma.sql`SELECT b."slug", b."name", count(*)::int AS count
    ${FROM} ${where([...scopeConditions(scope), Prisma.sql`b."id" IS NOT NULL`])}
    GROUP BY b."slug", b."name" ORDER BY count(*) DESC, b."name"`;
}

export function rangeFacetQuery(scope: QueryScope) {
  return Prisma.sql`SELECT min(o.price)::int AS "minPrice", max(o.price)::int AS "maxPrice",
      count(*) FILTER (WHERE p."condition" = 'USED')::int AS used,
      count(*)::int AS total
    ${FROM} ${where(scopeConditions(scope))}`;
}
