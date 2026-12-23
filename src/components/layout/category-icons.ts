import {
  Armchair,
  Car,
  CarFront,
  CircleDot,
  Cog,
  Disc3,
  Droplets,
  Drill,
  Fuel,
  Funnel,
  Lightbulb,
  type LucideIcon,
  MonitorPlay,
  Settings2,
  Spline,
  SprayCan,
  Thermometer,
  Wrench,
  Zap,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  'engine-parts': Cog,
  'oils-and-lubricants': Droplets,
  filters: Funnel,
  'brake-system': Disc3,
  'suspension-and-steering': Spline,
  'electrical-and-sensors': Zap,
  'cooling-system': Thermometer,
  'clutch-and-transmission': Settings2,
  'fuel-and-exhaust': Fuel,
  'body-parts-and-mirrors': CarFront,
  'turned-and-machined-parts': Drill,
  lighting: Lightbulb,
  'interior-styling': Armchair,
  'exterior-styling': Car,
  'multimedia-and-electronics': MonitorPlay,
  'wheels-and-rims': CircleDot,
  'car-care': SprayCan,
};

/** Icons staff can pick for a category in the admin, by name. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Cog,
  Droplets,
  Funnel,
  Disc3,
  Spline,
  Zap,
  Thermometer,
  Settings2,
  Fuel,
  CarFront,
  Drill,
  Lightbulb,
  Armchair,
  Car,
  MonitorPlay,
  CircleDot,
  SprayCan,
  Wrench,
};

/** A category's icon: the one picked in the admin, else the usual one for its slug. */
export const categoryIcon = (slug: string, icon?: string | null): LucideIcon =>
  (icon && CATEGORY_ICONS[icon]) || ICONS[slug] || Wrench;
