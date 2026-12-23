import { describe, expect, it } from 'vitest';
import { type FitRow, getFitment, yearRange } from '@/lib/fitment';
import {
  modelYears,
  parseVehicleCookie,
  resolveVehicle,
  sameVehicle,
  serializeVehicle,
  vehicleLabel,
  vehicleParams,
} from '@/lib/vehicle';

const cultus = { make: 'Suzuki', model: 'Cultus', year: 2018 };
const row = (patch: Partial<FitRow> = {}): FitRow => ({
  make: 'Suzuki',
  model: 'Cultus',
  variant: null,
  yearFrom: 2017,
  yearTo: null,
  ...patch,
});
const product = (compatibility: FitRow[], isUniversal = false) => ({ isUniversal, compatibility });

describe('getFitment', () => {
  it('says universal products fit every car', () => {
    expect(getFitment(product([], true), cultus)).toBe('universal');
    expect(getFitment(product([row({ model: 'Corolla' })], true), cultus)).toBe('universal');
  });

  it('asks to check when a product has no compatible list', () => {
    expect(getFitment(product([]), cultus)).toBe('check');
  });

  it('fits when the model and year are on the list', () => {
    expect(getFitment(product([row()]), cultus)).toBe('fits');
    expect(getFitment(product([row({ yearFrom: 2018, yearTo: 2018 })]), cultus)).toBe('fits');
  });

  it('compares names loosely, as written in different places', () => {
    expect(getFitment(product([row({ make: 'suzuki', model: 'CULTUS' })]), cultus)).toBe('fits');
  });

  it('does not fit outside the years or for another model', () => {
    expect(getFitment(product([row({ yearFrom: 2019 })]), cultus)).toBe('no');
    expect(getFitment(product([row({ yearFrom: 2010, yearTo: 2017 })]), cultus)).toBe('no');
    expect(getFitment(product([row({ model: 'Swift' })]), cultus)).toBe('no');
  });

  it('asks to check when the list names variants and the customer gave none', () => {
    expect(getFitment(product([row({ variant: 'VXL' })]), cultus)).toBe('check');
  });

  it('matches variants when both sides name one', () => {
    expect(getFitment(product([row({ variant: 'VXL' })]), { ...cultus, variant: 'VXL' })).toBe('fits');
    expect(getFitment(product([row({ variant: 'VXL' })]), { ...cultus, variant: 'AGS' })).toBe('no');
    expect(getFitment(product([row()]), { ...cultus, variant: 'AGS' })).toBe('fits');
  });
});

describe('yearRange', () => {
  it('writes open, closed and single-year ranges', () => {
    expect(yearRange(2014, null)).toBe('2014 onwards');
    expect(yearRange(2009, 2021)).toBe('2009 to 2021');
    expect(yearRange(2018, 2018)).toBe('2018');
  });
});

describe('vehicles', () => {
  it('accepts names or slugs and returns the official spelling', () => {
    expect(resolveVehicle({ make: 'suzuki', model: 'wagon-r', year: '2018', variant: 'vxl' })).toEqual({
      make: 'Suzuki',
      model: 'Wagon R',
      year: 2018,
      variant: 'VXL',
    });
  });

  it('rejects unknown cars, impossible years and unknown variants', () => {
    expect(resolveVehicle({ make: 'Suzuki', model: 'Cultus', year: 1990 })).toBeNull();
    expect(resolveVehicle({ make: 'Suzuki', model: 'Batmobile', year: 2018 })).toBeNull();
    expect(resolveVehicle({ make: 'Suzuki', model: 'Cultus', year: 2018, variant: 'GTI' })).toBeNull();
    expect(resolveVehicle({ make: 'Suzuki', model: 'Cultus', year: 'twenty' })).toBeNull();
  });

  it('round-trips through the cookie and ignores tampered cookies', () => {
    const car = { make: 'Toyota', model: 'Corolla', year: 2018 };
    expect(parseVehicleCookie(serializeVehicle(car))).toEqual(car);
    expect(parseVehicleCookie('not json')).toBeNull();
    expect(
      parseVehicleCookie(encodeURIComponent('{"make":"Toyota","model":"Corolla","year":1800}')),
    ).toBeNull();
    expect(parseVehicleCookie(undefined)).toBeNull();
  });

  it('writes URL parameters as slugs', () => {
    expect(vehicleParams({ make: 'Suzuki', model: 'Wagon R', year: 2018, variant: 'VXL' })).toEqual({
      make: 'suzuki',
      model: 'wagon-r',
      year: '2018',
      variant: 'vxl',
    });
  });

  it('labels cars and compares them', () => {
    expect(vehicleLabel(cultus)).toBe('Suzuki Cultus 2018');
    expect(vehicleLabel(cultus, false)).toBe('Cultus 2018');
    expect(sameVehicle(cultus, { ...cultus })).toBe(true);
    expect(sameVehicle(cultus, { ...cultus, variant: 'VXL' })).toBe(false);
    expect(sameVehicle(cultus, null)).toBe(false);
  });

  it('lists model years newest first', () => {
    const years = modelYears('Suzuki', 'Mehran');
    expect(years[0]).toBe(2019);
    expect(years.at(-1)).toBe(1989);
    expect(modelYears('Suzuki', 'Unknown')).toEqual([]);
  });
});
