import { slugify } from './utils';
import type { Vehicle } from './vehicle';

/** One row of a product's compatibility list. Names, as shown to customers. */
export type FitRow = {
  make: string;
  model: string;
  variant: string | null;
  yearFrom: number;
  yearTo: number | null;
};

/**
 * fits      the car is on the product's list
 * universal the product fits every car
 * check     we cannot be sure: no list, or the list names variants and the customer gave none
 * no        the product has a list and this car is not on it
 */
export type Fitment = 'fits' | 'universal' | 'check' | 'no';

const sameName = (a: string, b: string) => slugify(a) === slugify(b);

export function getFitment(
  product: { isUniversal: boolean; compatibility: FitRow[] },
  vehicle: Vehicle,
): Fitment {
  if (product.isUniversal) return 'universal';
  if (product.compatibility.length === 0) return 'check';

  const sameCar = product.compatibility.filter(
    (row) =>
      sameName(row.make, vehicle.make) &&
      sameName(row.model, vehicle.model) &&
      vehicle.year >= row.yearFrom &&
      (row.yearTo === null || vehicle.year <= row.yearTo),
  );
  if (sameCar.some((row) => row.variant === null)) return 'fits';
  if (!vehicle.variant) return sameCar.length ? 'check' : 'no';
  return sameCar.some((row) => sameName(row.variant!, vehicle.variant!)) ? 'fits' : 'no';
}

/** "2014 onwards", "2009 to 2021", "2018". */
export function yearRange(from: number, to: number | null) {
  if (to === null) return `${from} onwards`;
  return from === to ? String(from) : `${from} to ${to}`;
}
