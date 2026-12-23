import 'server-only';
import { cache } from 'react';
import { vehicleLabel } from '@/lib/vehicle';
import { db } from './db';
import { listGarage } from './garage';
import { getAccount } from './session';
import { getSavedVehicle } from './vehicle';

export const getServices = cache(() =>
  db().service.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: 'asc' },
    select: {
      slug: true,
      name: true,
      summary: true,
      imageUrl: true,
      videoUrl: true,
      fromPricePaisa: true,
    },
  }),
);

export const getService = cache((slug: string) =>
  db().service.findFirst({
    where: { slug, isActive: true },
    include: {
      packages: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
      offerings: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
      addons: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
      gallery: { where: { isActive: true }, orderBy: { sortOrder: 'asc' } },
    },
  }),
);

export type ServiceWithItems = NonNullable<Awaited<ReturnType<typeof getService>>>;

export const getLookbookTeaser = () =>
  db().lookbookItem.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { sortOrder: 'asc' },
    take: 3,
    select: { slug: true, title: true, vehicle: true, coverUrl: true },
  });

/** What the booking and quote forms start with: the signed-in customer's details and cars, or the saved car. */
export async function bookingPrefill() {
  const [account, saved] = await Promise.all([getAccount(), getSavedVehicle()]);
  const cars = account ? await listGarage(account.customerId) : [];
  const garage = cars.map((car) => vehicleLabel(car));
  const vehicle = garage[0] ?? (saved ? vehicleLabel(saved) : '');
  return {
    name: account?.name ?? '',
    phone: account?.phone ?? '',
    email: account?.email ?? '',
    vehicle,
    garage,
    signedIn: Boolean(account),
  };
}

export type BookingPrefill = Awaited<ReturnType<typeof bookingPrefill>>;
