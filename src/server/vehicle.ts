import 'server-only';
import { cookies } from 'next/headers';
import { parseVehicleCookie, VEHICLE_COOKIE } from '@/lib/vehicle';

/** The car the customer saved in this browser. Reading it makes the page dynamic. */
export async function getSavedVehicle() {
  return parseVehicleCookie((await cookies()).get(VEHICLE_COOKIE)?.value);
}
