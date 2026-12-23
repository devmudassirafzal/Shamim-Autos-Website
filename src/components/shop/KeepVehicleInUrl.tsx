'use client';

import { useEffect } from 'react';
import { type Vehicle, vehicleParams } from '@/lib/vehicle';

/**
 * The list was filtered by the saved car. Writes that car into the address,
 * without reloading, so a copied link shows the same parts.
 */
export function KeepVehicleInUrl({ vehicle }: { vehicle: Vehicle }) {
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('make')) return;
    for (const [key, value] of Object.entries(vehicleParams(vehicle))) url.searchParams.set(key, value);
    window.history.replaceState(window.history.state, '', url);
  }, [vehicle]);
  return null;
}
