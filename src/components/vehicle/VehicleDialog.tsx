'use client';

import { CarFront, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { vehicleLabel } from '@/lib/vehicle';
import { useChooseVehicle, useVehicle } from '@/stores/vehicle';
import { VehicleFinder } from './VehicleFinder';

export default function VehicleDialog({ onClose }: { onClose: () => void }) {
  const vehicle = useVehicle((state) => state.vehicle);
  const choose = useChooseVehicle();

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        title="Your car"
        description="Tell us once. The shop then shows the parts that fit it, on this device."
      >
        {vehicle && (
          <div className="flex items-center gap-3 rounded-card border border-neon/40 bg-surface p-4 shadow-glow-sm">
            <CarFront className="size-6 shrink-0 text-accent-ink" aria-hidden />
            <p className="grow">
              <span className="block type-mono-label text-muted">Saved car</span>
              <span className="type-h4">{vehicleLabel(vehicle)}</span>
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                choose(null);
                onClose();
              }}
            >
              <X aria-hidden /> Clear
            </Button>
          </div>
        )}
        <VehicleFinder size="dialog" onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
