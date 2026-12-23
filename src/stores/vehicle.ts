'use client';

import { usePathname, useRouter } from 'next/navigation';
import { create } from 'zustand';
import {
  parseVehicleCookie,
  serializeVehicle,
  type Vehicle,
  VEHICLE_COOKIE,
  vehicleParams,
} from '@/lib/vehicle';

// Kept in a cookie, not localStorage, so the server can filter the catalogue
// and mark product cards before the page reaches the browser.

const readCookie = () => {
  if (typeof document === 'undefined') return null;
  const entry = document.cookie.split('; ').find((item) => item.startsWith(`${VEHICLE_COOKIE}=`));
  return parseVehicleCookie(entry?.slice(VEHICLE_COOKIE.length + 1));
};

const writeCookie = (vehicle: Vehicle | null) => {
  document.cookie = vehicle
    ? `${VEHICLE_COOKIE}=${serializeVehicle(vehicle)}; path=/; max-age=${60 * 60 * 24 * 400}; samesite=lax`
    : `${VEHICLE_COOKIE}=; path=/; max-age=0; samesite=lax`;
};

type VehicleStore = { vehicle: Vehicle | null; setVehicle: (vehicle: Vehicle | null) => void };

/** Read it through `useHydrated`, as the server never sees this value. */
export const useVehicle = create<VehicleStore>()((set) => ({
  vehicle: readCookie(),
  setVehicle: (vehicle) => {
    writeCookie(vehicle);
    set({ vehicle });
  },
}));

const CAR_PARAMS = ['make', 'model', 'year', 'variant', 'fit', 'page'];
export const isListingPath = (pathname: string) =>
  pathname === '/shop' || pathname.startsWith('/shop/') || pathname === '/search';

/**
 * Saves the car and updates what is on screen: listings switch their URL to the
 * new car, other pages reload their server data so fit badges change.
 */
export function useChooseVehicle() {
  const router = useRouter();
  const pathname = usePathname();
  const setVehicle = useVehicle((state) => state.setVehicle);

  return (vehicle: Vehicle | null) => {
    setVehicle(vehicle);
    if (!isListingPath(pathname)) return router.refresh();
    const params = new URLSearchParams(window.location.search);
    for (const key of CAR_PARAMS) params.delete(key);
    if (vehicle) for (const [key, value] of Object.entries(vehicleParams(vehicle))) params.set(key, value);
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
}
