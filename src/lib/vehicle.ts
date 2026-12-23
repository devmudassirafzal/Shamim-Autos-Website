import { VEHICLES } from '@/config/vehicles';
import { slugify } from './utils';

/** A customer's car, by display name. `variant` is optional: many parts fit every variant. */
export type Vehicle = { make: string; model: string; year: number; variant?: string };

export const VEHICLE_COOKIE = 'sa-car';
const CURRENT_YEAR = new Date().getFullYear();

export const vehicleLabel = (vehicle: Vehicle, withMake = true) =>
  [withMake && vehicle.make, vehicle.model, vehicle.year, vehicle.variant].filter(Boolean).join(' ');

/** Years a model was sold, newest first. */
export function modelYears(make: string, model: string): number[] {
  const entry = VEHICLES.find((item) => item.name === make)?.models.find((item) => item.name === model);
  if (!entry) return [];
  const last = entry.to ?? CURRENT_YEAR;
  return Array.from({ length: last - entry.from + 1 }, (_, index) => last - index);
}

/**
 * Checks a car against the known makes, models, years and variants, and returns
 * it with the official spelling. Accepts names or slugs, so it serves both the
 * cookie and the URL. Anything unknown gives null.
 */
export function resolveVehicle(input: {
  make?: string | null;
  model?: string | null;
  year?: string | number | null;
  variant?: string | null;
}): Vehicle | null {
  const same = (a: string, b?: string | null) => Boolean(b) && slugify(a) === slugify(String(b));
  const make = VEHICLES.find((item) => same(item.name, input.make));
  const model = make?.models.find((item) => same(item.name, input.model));
  const year = Number(input.year);
  if (!make || !model || !Number.isInteger(year)) return null;
  if (year < model.from || year > (model.to ?? CURRENT_YEAR + 1)) return null;
  const variant = input.variant ? model.variants?.find((item) => same(item, input.variant)) : undefined;
  if (input.variant && !variant) return null;
  return { make: make.name, model: model.name, year, ...(variant ? { variant } : {}) };
}

export const serializeVehicle = (vehicle: Vehicle) => encodeURIComponent(JSON.stringify(vehicle));

export function parseVehicleCookie(value: string | undefined | null): Vehicle | null {
  if (!value) return null;
  try {
    return resolveVehicle(JSON.parse(decodeURIComponent(value)));
  } catch {
    return null;
  }
}

/** URL parameters for a car, as slugs: ?make=suzuki&model=cultus&year=2018. */
export const vehicleParams = (vehicle: Vehicle): Record<string, string> => ({
  make: slugify(vehicle.make),
  model: slugify(vehicle.model),
  year: String(vehicle.year),
  ...(vehicle.variant ? { variant: slugify(vehicle.variant) } : {}),
});

export const sameVehicle = (a: Vehicle | null, b: Vehicle | null) =>
  Boolean(a && b) && vehicleLabel(a!) === vehicleLabel(b!);
