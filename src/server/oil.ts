import 'server-only';
import { bottlesNeeded, parseLitres } from '@/lib/oil';
import type { ProductCard } from '@/lib/product';
import { slugify } from '@/lib/utils';
import type { Vehicle } from '@/lib/vehicle';
import { getCards } from './catalogue';
import { db } from './db';

export type OilAdvice = {
  viscosity: string;
  litres: number;
  changeIntervalKm: number | null;
  note: string | null;
  oil: { card: ProductCard; variantId: string; bottles: number; bottleLitres: number | null } | null;
  filter: { card: ProductCard; variantId: string } | null;
};

/** The oil grade, amount and parts for a car, from the OilRecommendation table. */
export async function oilAdvice(vehicle: Vehicle): Promise<OilAdvice | null> {
  const model = await db().vehicleModel.findFirst({
    where: { slug: slugify(vehicle.model), make: { slug: slugify(vehicle.make) } },
    select: { id: true, variants: { select: { id: true, name: true } } },
  });
  if (!model) return null;
  const variantId = vehicle.variant
    ? model.variants.find((item) => item.name === vehicle.variant)?.id
    : undefined;
  const rows = await db().oilRecommendation.findMany({
    where: {
      modelId: model.id,
      yearFrom: { lte: vehicle.year },
      OR: [{ yearTo: null }, { yearTo: { gte: vehicle.year } }],
    },
    include: {
      productVariant: { select: { id: true, productId: true, product: { select: { specs: true } } } },
      filterVariant: { select: { id: true, productId: true } },
    },
    orderBy: { yearFrom: 'desc' },
  });
  // A row for the exact variant wins over one for every variant.
  const row =
    rows.find((item) => variantId && item.vehicleVariantId === variantId) ??
    rows.find((item) => item.vehicleVariantId === null);
  if (!row) return null;

  const [oilCard, filterCard] = await getCards(
    [row.productVariant?.productId, row.filterVariant?.productId].filter((id): id is string => Boolean(id)),
    vehicle,
  ).then((cards) => [
    cards.find((card) => card.id === row.productVariant?.productId),
    cards.find((card) => card.id === row.filterVariant?.productId),
  ]);
  const litres = row.capacityMl / 1000;
  const bottleLitres = parseLitres(
    row.productVariant?.product.specs.find((spec) => /volume|size|pack/i.test(spec.name))?.value,
  );

  return {
    viscosity: row.viscosity,
    litres,
    changeIntervalKm: row.changeIntervalKm,
    note: row.note,
    oil:
      oilCard && row.productVariant
        ? {
            card: oilCard,
            variantId: row.productVariant.id,
            bottles: bottlesNeeded(litres, bottleLitres),
            bottleLitres,
          }
        : null,
    filter: filterCard && row.filterVariant ? { card: filterCard, variantId: row.filterVariant.id } : null,
  };
}
