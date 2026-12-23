import {
  Armchair,
  Car,
  CircleDot,
  Cog,
  Disc3,
  Lightbulb,
  type LucideIcon,
  MonitorPlay,
  PaintRoller,
  Ruler,
  SprayCan,
  Wrench,
} from 'lucide-react';

// Admins pick an icon by its Lucide name. Only these are bundled; anything else shows the wrench.
const ICONS: Record<string, LucideIcon> = {
  armchair: Armchair,
  car: Car,
  'circle-dot': CircleDot,
  cog: Cog,
  'disc-3': Disc3,
  lightbulb: Lightbulb,
  'monitor-play': MonitorPlay,
  'paint-roller': PaintRoller,
  ruler: Ruler,
  'spray-can': SprayCan,
  wrench: Wrench,
};

export const OFFERING_ICONS = Object.keys(ICONS);
export const offeringIcon = (name: string | null): LucideIcon => (name && ICONS[name]) || Wrench;
