import 'server-only';
import type { ActionResult } from '@/lib/action-result';
import type { Vehicle } from '@/lib/vehicle';
import { db } from './db';

const MAX_CARS = 20;

export async function addGarageCar(
  customerId: string,
  { make, model, year, variant }: Vehicle,
): Promise<ActionResult> {
  const known = await db().vehicleModel.findFirst({
    where: { name: model, make: { name: make } },
    select: { id: true, variants: { where: { name: variant ?? '' }, select: { id: true } } },
  });
  if (!known)
    return { ok: false, message: 'We do not have this car in our list yet. Please message us on WhatsApp.' };
  const car = { modelId: known.id, variantId: known.variants[0]?.id ?? null, year };

  const cars = await db().garageVehicle.findMany({ where: { customerId } });
  if (
    cars.some(
      (item) => item.modelId === car.modelId && item.variantId === car.variantId && item.year === year,
    )
  )
    return { ok: false, message: 'This car is already in your garage.' };
  if (cars.length >= MAX_CARS) return { ok: false, message: `You can save up to ${MAX_CARS} cars.` };
  await db().garageVehicle.create({ data: { customerId, ...car, isPrimary: !cars.length } });
  return { ok: true };
}

export type GarageCar = Vehicle & { id: string; isPrimary: boolean };

export async function listGarage(customerId: string): Promise<GarageCar[]> {
  const cars = await db().garageVehicle.findMany({
    where: { customerId },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      year: true,
      isPrimary: true,
      variant: { select: { name: true } },
      model: { select: { name: true, make: { select: { name: true } } } },
    },
  });
  return cars.map(({ id, year, isPrimary, variant, model }) => ({
    id,
    isPrimary,
    make: model.make.name,
    model: model.name,
    year,
    ...(variant && { variant: variant.name }),
  }));
}
