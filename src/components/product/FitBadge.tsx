import { Badge } from '@/components/ui/badge';
import type { Fitment } from '@/lib/fitment';

/** Green when the car is listed, amber when the customer should check, nothing when no car is chosen. */
export function FitBadge({ fitment, ownCar = true }: { fitment: Fitment | null; ownCar?: boolean }) {
  if (!fitment) return null;
  if (fitment === 'fits') return <Badge status="fits">{ownCar ? 'Fits your car' : 'Fits this car'}</Badge>;
  if (fitment === 'universal') return <Badge status="universal" />;
  return <Badge status="check" />;
}
