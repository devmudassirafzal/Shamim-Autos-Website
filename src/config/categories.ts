import { slugify } from '@/lib/utils';

export type CategoryNode = { name: string; slug: string; children: CategoryNode[] };
export type Department = CategoryNode & { type: 'PARTS' | 'DECORATION'; tagline: string };

const node = (name: string, children: string[] = []): CategoryNode => ({
  name,
  slug: slugify(name),
  children: children.map((child) => node(child)),
});

/** One source for the menus, the placeholder pages and the database seed. */
export const DEPARTMENTS: Department[] = [
  {
    type: 'PARTS',
    name: 'Spare Parts',
    slug: 'spare-parts',
    tagline: 'Keep it running right',
    children: [
      'Engine Parts',
      'Oils & Lubricants',
      'Filters',
      'Brake System',
      'Suspension & Steering',
      'Electrical & Sensors',
      'Cooling System',
      'Clutch & Transmission',
      'Fuel & Exhaust',
      'Body Parts & Mirrors',
      'Turned & Machined Parts',
    ].map((name) => node(name)),
  },
  {
    type: 'DECORATION',
    name: 'Decoration',
    slug: 'decoration',
    tagline: 'Make it yours',
    children: [
      node('Lighting', ['LED Headlights', 'Fog Lamps', 'Ambient & Interior Lights', 'DRLs']),
      node('Interior Styling', [
        'Seat Covers',
        'Steering Covers',
        'Floor Mats',
        'Dashboard Kits',
        'Perfumes',
      ]),
      node('Exterior Styling', [
        'Body Kits',
        'Spoilers',
        'Chrome Trims',
        'Door Visors',
        'Wraps & Vinyl',
        'Stickers',
      ]),
      node('Multimedia & Electronics', ['Android Panels', 'Cameras', 'Dashcams', 'Speakers']),
      node('Wheels & Rims'),
      node('Car Care', ['Polish', 'Cleaners', 'Covers']),
    ],
  },
];

export const categoryHref = (...slugs: string[]) => `/shop/${slugs.join('/')}`;
