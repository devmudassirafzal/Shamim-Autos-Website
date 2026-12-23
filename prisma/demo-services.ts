import { rupees } from '../src/lib/money';

// The workshop's services. Names, job types and kinds of decoration work are real and always seeded.
// Prices, packages, opening hours, oil recommendations and pictures below `DEMO` are invented for testing.

export const SERVICES = [
  {
    slug: 'oil-change',
    name: 'Oil change',
    summary: 'Engine oil and filter changed while you wait, with the right grade for your car.',
    durationMinutes: 30,
    bookable: true,
  },
  {
    slug: 'turning',
    name: 'Turning work',
    summary:
      'Lathe and machining work: bushes made, shafts repaired, drums and discs skimmed, parts made to size.',
    durationMinutes: 120,
    bookable: false,
  },
  {
    slug: 'decoration',
    name: 'Decoration & installation',
    summary: 'Lights, seat covers, wraps, body kits and multimedia fitted neatly at our workshop.',
    durationMinutes: 120,
    bookable: true,
  },
];

/** Job types and kinds of work. Icons are Lucide names. */
export const OFFERINGS: Record<string, { name: string; description: string; icon: string }[]> = {
  turning: [
    { name: 'Bush making', description: 'New bushes turned to size in brass, steel or nylon.', icon: 'cog' },
    { name: 'Shaft repair', description: 'Worn shafts built up, turned true and fitted.', icon: 'ruler' },
    {
      name: 'Pulley work',
      description: 'Pulleys trued, bored or made to match the original.',
      icon: 'circle-dot',
    },
    {
      name: 'Flywheel, drum and disc skimming',
      description: 'Smooth, true surfaces again, so brakes and clutch work without judder.',
      icon: 'disc-3',
    },
    {
      name: 'Custom parts',
      description: 'Parts no longer sold, made from a sample, a drawing or measurements.',
      icon: 'wrench',
    },
  ],
  decoration: [
    {
      name: 'LED and ambient light installation',
      description: 'Headlights, fog lamps, DRLs and interior ambient lights, wired safely.',
      icon: 'lightbulb',
    },
    {
      name: 'Seat cover fitting',
      description: 'Tight, wrinkle-free fitting for every seat.',
      icon: 'armchair',
    },
    {
      name: 'Wraps and vinyl',
      description: 'Full and partial wraps, roof and mirror wraps, stickers and chrome delete.',
      icon: 'paint-roller',
    },
    {
      name: 'Body kit fitting',
      description: 'Spoilers, bumpers, skirts and visors fitted and aligned.',
      icon: 'car',
    },
    {
      name: 'Android panel and camera installation',
      description: 'Panels, reverse and 360 cameras and dashcams, with clean wiring.',
      icon: 'monitor-play',
    },
    { name: 'Detailing', description: 'Polish, interior cleaning and paint protection.', icon: 'spray-can' },
  ],
};

export const DEMO = {
  pictures: {
    'oil-change': '/placeholders/services/oil-change.webp',
    turning: '/placeholders/services/turning.webp',
    decoration: '/placeholders/services/decoration.webp',
  } as Record<string, string>,
  fromPrice: { 'oil-change': rupees(2500), turning: rupees(1500), decoration: rupees(3000) } as Record<
    string,
    number
  >,

  packages: [
    {
      name: 'Basic',
      description: 'Mineral oil for older cars and everyday driving.',
      includes: ['Mineral engine oil', 'Labour', 'Oil level and leak check'],
      oilBrands: ['Shell', 'Total'],
      pricePaisa: rupees(2500),
      durationMinutes: 30,
    },
    {
      name: 'Standard',
      description: 'Semi-synthetic oil and a new oil filter. Right for most cars.',
      includes: ['Semi-synthetic engine oil', 'New oil filter', 'Labour', '10-point check'],
      oilBrands: ['ZIC', 'Shell', 'Total'],
      pricePaisa: rupees(4500),
      durationMinutes: 30,
      isPopular: true,
    },
    {
      name: 'Premium',
      description: 'Fully synthetic oil, new filters and fluid top-ups.',
      includes: [
        'Fully synthetic engine oil',
        'New oil filter',
        'Air filter cleaned',
        'Coolant, brake and washer fluid top-up',
        '10-point check',
      ],
      oilBrands: ['Shell', 'ZIC', 'Idemitsu'],
      pricePaisa: rupees(8500),
      durationMinutes: 45,
    },
  ],

  addons: {
    'oil-change': [
      { name: 'Oil filter', pricePaisa: rupees(900) },
      { name: 'Air filter', pricePaisa: rupees(1500) },
      { name: 'AC filter', pricePaisa: rupees(1800) },
      { name: 'Coolant top-up', pricePaisa: rupees(600) },
    ],
  } as Record<string, { name: string; pricePaisa: number }[]>,

  gallery: [
    { title: 'Brass bush made to size', slug: 'bush' },
    { title: 'Brake drum skimmed', slug: 'drum' },
    { title: 'Crank pulley trued', slug: 'pulley' },
  ],

  /** Sample opening hours, Pakistan time: Monday to Saturday, with a Friday prayer break. Sunday closed. */
  hours: [1, 2, 3, 4, 6]
    .map((weekday) => ({ weekday, start: '10:00', end: '19:00' }))
    .concat([
      { weekday: 5, start: '10:00', end: '12:30' },
      { weekday: 5, start: '14:30', end: '19:00' },
    ]),
  slots: {
    'oil-change': { minutes: 30, capacity: 2 },
    decoration: { minutes: 120, capacity: 1 },
  } as Record<string, { minutes: number; capacity: number }>,

  lookbook: [
    {
      title: 'Civic with ambient lights',
      slug: 'civic-ambient-lights',
      vehicle: 'Honda Civic 2019',
      cover: 'lighting-1',
    },
    {
      title: 'Corolla seat covers',
      slug: 'corolla-seat-covers',
      vehicle: 'Toyota Corolla 2021',
      cover: 'interior-styling-1',
    },
    {
      title: 'Alto roof wrap',
      slug: 'alto-roof-wrap',
      vehicle: 'Suzuki Alto 2022',
      cover: 'exterior-styling-1',
    },
  ],
};

const SYNTHETIC_5W30 = 'Fully Synthetic Engine Oil 5W-30, 4 L';
const SYNTHETIC_0W20 = 'Fully Synthetic Engine Oil 0W-20, 3 L';
const MINERAL_20W50 = 'Mineral Engine Oil 20W-50, 3 L';
const TOYOTA_FILTER = 'Oil Filter for Toyota 1.3 to 1.8';
const SUZUKI_FILTER = 'Oil Filter for Suzuki 660 to 1000 cc';

type Oil = {
  model: string;
  from: number;
  to?: number;
  viscosity: string;
  litres: number;
  oil?: string;
  filter?: string;
  everyKm?: number;
};

/** Sample oil grades and capacities, roughly right but not checked. The owner must check them in the admin. */
export const DEMO_OIL: Oil[] = [
  {
    model: 'Suzuki Mehran',
    from: 1989,
    viscosity: '20W-50',
    litres: 2.7,
    oil: MINERAL_20W50,
    filter: SUZUKI_FILTER,
    everyKm: 3000,
  },
  {
    model: 'Suzuki Alto',
    from: 2019,
    viscosity: '5W-30',
    litres: 2.7,
    oil: SYNTHETIC_5W30,
    filter: SUZUKI_FILTER,
    everyKm: 5000,
  },
  {
    model: 'Suzuki Cultus',
    from: 2000,
    to: 2016,
    viscosity: '20W-50',
    litres: 3.2,
    oil: MINERAL_20W50,
    filter: SUZUKI_FILTER,
    everyKm: 3000,
  },
  {
    model: 'Suzuki Cultus',
    from: 2017,
    viscosity: '5W-30',
    litres: 3.2,
    oil: SYNTHETIC_5W30,
    filter: SUZUKI_FILTER,
    everyKm: 5000,
  },
  {
    model: 'Suzuki Wagon R',
    from: 2014,
    viscosity: '5W-30',
    litres: 3.0,
    oil: SYNTHETIC_5W30,
    filter: SUZUKI_FILTER,
    everyKm: 5000,
  },
  { model: 'Suzuki Swift', from: 2010, viscosity: '5W-30', litres: 3.1, oil: SYNTHETIC_5W30, everyKm: 5000 },
  {
    model: 'Suzuki Bolan',
    from: 1988,
    viscosity: '20W-50',
    litres: 2.7,
    oil: MINERAL_20W50,
    filter: SUZUKI_FILTER,
    everyKm: 3000,
  },
  {
    model: 'Toyota Corolla',
    from: 1996,
    to: 2008,
    viscosity: '20W-50',
    litres: 3.7,
    oil: MINERAL_20W50,
    filter: TOYOTA_FILTER,
    everyKm: 3000,
  },
  {
    model: 'Toyota Corolla',
    from: 2009,
    viscosity: '5W-30',
    litres: 4.2,
    oil: SYNTHETIC_5W30,
    filter: TOYOTA_FILTER,
    everyKm: 5000,
  },
  {
    model: 'Toyota Yaris',
    from: 2020,
    viscosity: '0W-20',
    litres: 3.4,
    oil: SYNTHETIC_0W20,
    filter: TOYOTA_FILTER,
    everyKm: 7500,
  },
  {
    model: 'Toyota Vitz',
    from: 1999,
    viscosity: '5W-30',
    litres: 3.2,
    oil: SYNTHETIC_5W30,
    filter: TOYOTA_FILTER,
    everyKm: 5000,
  },
  { model: 'Toyota Aqua', from: 2012, viscosity: '0W-20', litres: 3.4, oil: SYNTHETIC_0W20, everyKm: 7500 },
  { model: 'Toyota Fortuner', from: 2013, viscosity: '15W-40 diesel', litres: 7.5, everyKm: 7500 },
  { model: 'Toyota Hilux Revo', from: 2016, viscosity: '15W-40 diesel', litres: 7.5, everyKm: 7500 },
  {
    model: 'Honda City',
    from: 1997,
    to: 2008,
    viscosity: '20W-50',
    litres: 3.4,
    oil: MINERAL_20W50,
    everyKm: 3000,
  },
  { model: 'Honda City', from: 2009, viscosity: '0W-20', litres: 3.6, oil: SYNTHETIC_0W20, everyKm: 5000 },
  { model: 'Honda Civic', from: 1996, viscosity: '5W-30', litres: 4.0, oil: SYNTHETIC_5W30, everyKm: 5000 },
  { model: 'Honda BR-V', from: 2017, viscosity: '0W-20', litres: 3.6, oil: SYNTHETIC_0W20, everyKm: 5000 },
  { model: 'Honda Vezel', from: 2013, viscosity: '0W-20', litres: 3.6, oil: SYNTHETIC_0W20, everyKm: 7500 },
  { model: 'Daihatsu Mira', from: 2006, viscosity: '0W-20', litres: 2.9, oil: SYNTHETIC_0W20, everyKm: 5000 },
  {
    model: 'Daihatsu Cuore',
    from: 2000,
    viscosity: '20W-50',
    litres: 2.8,
    oil: MINERAL_20W50,
    everyKm: 3000,
  },
  { model: 'KIA Picanto', from: 2019, viscosity: '5W-30', litres: 3.2, oil: SYNTHETIC_5W30, everyKm: 5000 },
  { model: 'KIA Sportage', from: 2019, viscosity: '5W-30', litres: 4.5, oil: SYNTHETIC_5W30, everyKm: 7500 },
  { model: 'KIA Stonic', from: 2021, viscosity: '5W-30', litres: 3.6, oil: SYNTHETIC_5W30, everyKm: 7500 },
  {
    model: 'Hyundai Tucson',
    from: 2020,
    viscosity: '5W-30',
    litres: 4.5,
    oil: SYNTHETIC_5W30,
    everyKm: 7500,
  },
  {
    model: 'Hyundai Elantra',
    from: 2021,
    viscosity: '5W-30',
    litres: 4.2,
    oil: SYNTHETIC_5W30,
    everyKm: 7500,
  },
  {
    model: 'Changan Alsvin',
    from: 2021,
    viscosity: '5W-30',
    litres: 4.0,
    oil: SYNTHETIC_5W30,
    everyKm: 5000,
  },
  { model: 'MG HS', from: 2020, viscosity: '5W-30', litres: 4.5, oil: SYNTHETIC_5W30, everyKm: 7500 },
  { model: 'Haval H6', from: 2022, viscosity: '5W-30', litres: 4.5, oil: SYNTHETIC_5W30, everyKm: 7500 },
];
