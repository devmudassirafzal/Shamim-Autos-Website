import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import { z } from 'zod';
import { type CategoryNode, DEPARTMENTS } from '../src/config/categories';
import { VEHICLES } from '../src/config/vehicles';
import { PrismaClient } from '../src/generated/prisma/client';
import { rupees } from '../src/lib/money';
import { slugify } from '../src/lib/utils';
import { CATEGORY_CONTENT } from '../src/config/category-content';
import { DEMO_PRODUCTS, type DemoProduct } from './demo-products';
import { DEMO, DEMO_OIL, OFFERINGS, SERVICES } from './demo-services';

// Safe to run again: existing rows are updated or left alone, never duplicated.

const adminSchema = z.object({
  ADMIN_NAME: z.string().trim().min(1, 'is empty'),
  ADMIN_EMAIL: z.email().toLowerCase(),
  // bcrypt ignores everything after 72 bytes.
  ADMIN_PASSWORD: z.string().min(12, 'use at least 12 characters').max(72),
});

const env = adminSchema.safeParse(process.env);

if (!env.success) {
  const problems = env.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`).join('\n');
  console.error(`The seed needs the first admin account in .env:\n${problems}`);
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }),
});

async function seedOwner({
  ADMIN_NAME: name,
  ADMIN_EMAIL: email,
  ADMIN_PASSWORD,
}: z.infer<typeof adminSchema>) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return console.log('Owner account already exists, left unchanged.');
  await db.user.create({
    data: { name, email, role: 'OWNER', passwordHash: await hash(ADMIN_PASSWORD, 12) },
  });
}

async function seedCategories() {
  const idByPath = new Map<string, string>();

  for (const department of DEPARTMENTS) {
    const save = async (node: CategoryNode, sortOrder: number, parent?: { id: string; path: string }) => {
      const path = parent ? `${parent.path}/${node.slug}` : node.slug;
      const data = {
        name: node.name,
        slug: node.slug,
        type: department.type,
        sortOrder,
        parentId: parent?.id,
      };
      const { id } = await db.category.upsert({ where: { path }, create: { path, ...data }, update: data });
      idByPath.set(path, id);
      for (const [index, child] of node.children.entries()) await save(child, index, { id, path });
    };
    await save(department, DEPARTMENTS.indexOf(department));
  }
  return idByPath;
}

async function seedVehicles() {
  const idByName = new Map<string, string>();

  for (const [sortOrder, { name, models }] of VEHICLES.entries()) {
    const slug = slugify(name);
    const make = await db.vehicleMake.upsert({
      where: { slug },
      create: { name, slug, sortOrder },
      update: {},
    });

    for (const { name: modelName, from: yearFrom, to: yearTo, variants = [] } of models) {
      const modelSlug = slugify(modelName);
      const model = await db.vehicleModel.upsert({
        where: { makeId_slug: { makeId: make.id, slug: modelSlug } },
        create: { makeId: make.id, name: modelName, slug: modelSlug, yearFrom, yearTo },
        update: {},
      });
      idByName.set(`${name} ${modelName}`, model.id);
      await db.vehicleVariant.createMany({
        data: variants.map((variant) => ({ modelId: model.id, name: variant })),
        skipDuplicates: true,
      });
    }
  }
  return idByName;
}

function parseFit(text: string, models: Map<string, string>) {
  const match = /^(.+) (\d{4})-(\d{4})?$/.exec(text);
  const modelId = match?.[1] && models.get(match[1]);
  if (!match || !modelId) throw new Error(`Unknown vehicle in demo data: "${text}"`);
  return { modelId, yearFrom: Number(match[2]), yearTo: match[3] ? Number(match[3]) : null };
}

/** Fills in category text once. Text the owner has edited is never overwritten. */
async function seedCategoryContent() {
  for (const [path, content] of Object.entries(CATEGORY_CONTENT)) {
    await db.category.updateMany({ where: { path, description: null }, data: content });
  }
}

/** The workshop's real services and the kinds of work they cover. Prices are left for the owner. */
async function seedServices() {
  for (const [sortOrder, service] of SERVICES.entries()) {
    const saved = await db.service.upsert({
      where: { slug: service.slug },
      create: { ...service, sortOrder },
      update: {},
    });
    const offerings = OFFERINGS[service.slug] ?? [];
    if (offerings.length && !(await db.serviceOffering.count({ where: { serviceId: saved.id } })))
      await db.serviceOffering.createMany({
        data: offerings.map((item, index) => ({ ...item, serviceId: saved.id, sortOrder: index })),
      });
  }
}

const minutes = (time: string) => {
  const [hours, mins] = time.split(':').map(Number);
  return hours! * 60 + mins!;
};

/** Sample prices, packages, add-ons, opening hours, pictures and oil grades, so the service pages can be tested. */
async function seedDemoServices() {
  const services = await db.service.findMany({ select: { id: true, slug: true, imageUrl: true } });
  for (const service of services) {
    if (!service.imageUrl && DEMO.pictures[service.slug])
      await db.service.update({
        where: { id: service.id },
        data: { imageUrl: DEMO.pictures[service.slug], fromPricePaisa: DEMO.fromPrice[service.slug] },
      });
    const addons = DEMO.addons[service.slug] ?? [];
    if (addons.length && !(await db.serviceAddon.count({ where: { serviceId: service.id } })))
      await db.serviceAddon.createMany({
        data: addons.map((addon, index) => ({
          ...addon,
          serviceId: service.id,
          sortOrder: index,
          isDemo: true,
        })),
      });
    const slots = DEMO.slots[service.slug];
    if (slots && !(await db.slotRule.count({ where: { serviceId: service.id } })))
      await db.slotRule.createMany({
        data: DEMO.hours.map(({ weekday, start, end }) => ({
          serviceId: service.id,
          weekday,
          startMinute: minutes(start),
          endMinute: minutes(end),
          slotMinutes: slots.minutes,
          capacity: slots.capacity,
        })),
      });
  }

  const oil = services.find((service) => service.slug === 'oil-change')!;
  if (!(await db.servicePackage.count({ where: { serviceId: oil.id } })))
    await db.servicePackage.createMany({
      data: DEMO.packages.map((item, index) => ({
        ...item,
        serviceId: oil.id,
        sortOrder: index,
        isDemo: true,
      })),
    });

  const turning = services.find((service) => service.slug === 'turning')!;
  if (!(await db.serviceGalleryItem.count({ where: { serviceId: turning.id } })))
    await db.serviceGalleryItem.createMany({
      data: DEMO.gallery.map(({ title, slug }, index) => ({
        serviceId: turning.id,
        title,
        beforeUrl: `/placeholders/services/${slug}-before.webp`,
        afterUrl: `/placeholders/services/${slug}-after.webp`,
        sortOrder: index,
        isDemo: true,
      })),
    });

  for (const [sortOrder, item] of DEMO.lookbook.entries())
    await db.lookbookItem.upsert({
      where: { slug: item.slug },
      create: {
        title: item.title,
        slug: item.slug,
        vehicle: item.vehicle,
        description: 'Sample entry for testing. Real photos of finished cars come from the workshop.',
        coverUrl: `/placeholders/${item.cover}.webp`,
        status: 'PUBLISHED',
        sortOrder,
        isDemo: true,
      },
      update: {},
    });
}

/** Sample oil grades for the Oil Finder, linked to the demo oils and filters. */
async function seedDemoOil(models: Map<string, string>) {
  if (await db.oilRecommendation.count()) return;
  const variantOf = async (name?: string) =>
    name
      ? (
          await db.productVariant.findFirst({
            where: { product: { slug: slugify(name) } },
            select: { id: true },
          })
        )?.id
      : undefined;
  for (const item of DEMO_OIL) {
    const modelId = models.get(item.model);
    if (!modelId) throw new Error(`Unknown car in oil data: "${item.model}"`);
    await db.oilRecommendation.create({
      data: {
        isDemo: true,
        modelId,
        yearFrom: item.from,
        yearTo: item.to ?? null,
        viscosity: item.viscosity,
        capacityMl: Math.round(item.litres * 1000),
        changeIntervalKm: item.everyKm ?? null,
        productVariantId: await variantOf(item.oil),
        filterVariantId: await variantOf(item.filter),
        note: "Sample data. Check your owner's manual or ask us before buying.",
      },
    });
  }
}

/** Sample delivery zones so delivery estimates work in testing. The owner must check the days and prices. */
async function seedSampleShipping() {
  const zones = [
    {
      name: 'Major cities (sample)',
      cities: ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan'],
      isDefault: false,
      rate: {
        name: 'Courier',
        maxWeightGrams: 2000,
        pricePaisa: rupees(250),
        extraKgPaisa: rupees(80),
        freeAbovePaisa: rupees(10000),
        minDays: 2,
        maxDays: 4,
      },
    },
    {
      name: 'Rest of Pakistan (sample)',
      cities: [],
      isDefault: true,
      rate: {
        name: 'Courier',
        maxWeightGrams: 2000,
        pricePaisa: rupees(350),
        extraKgPaisa: rupees(100),
        freeAbovePaisa: rupees(15000),
        minDays: 3,
        maxDays: 6,
      },
    },
  ];
  for (const { rate, ...zone } of zones) {
    if (await db.shippingZone.findUnique({ where: { name: zone.name } })) continue;
    if (zone.isDefault && (await db.shippingZone.findFirst({ where: { isDefault: true } }))) continue;
    await db.shippingZone.create({ data: { ...zone, rates: { create: rate } } });
  }
}

/** Placeholder accounts, so the payment steps can be tested. The numbers are deliberately impossible. */
async function seedSamplePayments() {
  if (await db.paymentAccount.count()) return;
  await db.paymentAccount.createMany({
    data: [
      { method: 'JAZZCASH', title: 'SAMPLE ACCOUNT, DO NOT PAY', number: '0300-0000000' },
      { method: 'EASYPAISA', title: 'SAMPLE ACCOUNT, DO NOT PAY', number: '0300-0000000', sortOrder: 1 },
      {
        method: 'BANK_TRANSFER',
        title: 'SAMPLE ACCOUNT, DO NOT PAY',
        number: 'PK00 SMPL 0000 0000 0000 0000',
        bankName: 'Sample Bank',
        sortOrder: 2,
      },
    ],
  });
}

/** A sample cash-on-delivery fee, so the checkout line can be seen. */
async function seedSampleSettings() {
  await db.setting.upsert({
    where: { key: 'commerce' },
    create: { key: 'commerce', value: { maxCodPaisa: rupees(50000), codFeePaisa: rupees(50) } },
    update: {},
  });
}

async function seedSampleCoupons() {
  await db.coupon.createMany({
    skipDuplicates: true,
    data: [
      {
        isDemo: true,
        code: 'SAMPLE10',
        type: 'PERCENT',
        value: 10,
        minOrderPaisa: rupees(2000),
        maxDiscountPaisa: rupees(1000),
      },
      { code: 'SAMPLE500', type: 'FIXED', value: rupees(500), minOrderPaisa: rupees(5000) },
      { code: 'SAMPLESHIP', type: 'FREE_SHIPPING', minOrderPaisa: rupees(3000) },
    ],
  });
}

// Oils, fluids, coolant and batteries go in every car, but only in the right grade or size.
// They show "Check fitment" instead of "Universal fit".
const CHECK_FIRST = new Set([
  'Fully Synthetic Engine Oil 5W-30, 4 L',
  'Fully Synthetic Engine Oil 0W-20, 3 L',
  'Mineral Engine Oil 20W-50, 3 L',
  'CVT Transmission Fluid, 4 L',
  'DOT 4 Brake Fluid, 500 ml',
  'Maintenance-Free Battery 45 Ah',
  'Long-Life Coolant, 4 L',
  'Sport Steering Cover, 38 cm',
  'Stainless Steel Exhaust Tip',
]);

/** Reconditioned items, to show the condition filter. */
const USED = new Set(['Side Mirror with Indicator, Right', 'Aluminium Radiator', 'In-Tank Fuel Pump']);

/** Products sold in several options. Stock is split between them. */
const OPTIONS: Record<string, string[]> = {
  'Sport Steering Cover, 38 cm': ['Black', 'Red stitching', 'Beige'],
  'Leatherette Seat Cover Set': ['Black', 'Black and red'],
};

// Decoration that is fitted at the workshop links to the installation service.
const NO_INSTALL = ['decoration/car-care', 'decoration/interior-styling/perfumes'];

const demoDescription = (item: DemoProduct) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', marks: [{ type: 'bold' }], text: 'Demo product. ' },
        {
          type: 'text',
          text: `The price, stock and part number of this ${item.brand} item are invented for testing the shop.`,
        },
      ],
    },
    { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: 'At a glance' }] },
    {
      type: 'bulletList',
      content: Object.entries(item.specs).map(([name, value]) => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: `${name}: ${value}` }] }],
      })),
    },
  ],
});

async function seedProduct(
  item: DemoProduct,
  number: number,
  categories: Map<string, string>,
  models: Map<string, string>,
  installServiceId: string | undefined,
) {
  const categoryId = categories.get(item.category);
  if (!categoryId) throw new Error(`Unknown category in demo data: "${item.category}"`);

  const slug = slugify(item.name);
  if (await db.product.findUnique({ where: { slug }, select: { id: true } })) return;

  const code = String(number).padStart(4, '0');
  const topCategory = item.category.split('/')[1];
  const brandSlug = slugify(item.brand);
  const options = OPTIONS[item.name] ?? ['Standard'];
  const fitsAll = item.fits.length === 0;
  const installable =
    item.category.startsWith('decoration/') && !NO_INSTALL.some((path) => item.category.startsWith(path));

  await db.product.create({
    data: {
      name: item.name,
      slug,
      summary: Object.values(item.specs).slice(0, 3).join(' · '),
      description: demoDescription(item),
      status: 'ACTIVE',
      condition: USED.has(item.name) ? 'USED' : 'NEW',
      isDemo: true,
      isFeatured: item.featured ?? false,
      isUniversal: fitsAll && !CHECK_FIRST.has(item.name),
      soldCount: (number * 37) % 50,
      category: { connect: { id: categoryId } },
      installService: installable && installServiceId ? { connect: { id: installServiceId } } : undefined,
      brand: {
        connectOrCreate: {
          where: { slug: brandSlug },
          create: { name: item.brand, slug: brandSlug, isDemo: true },
        },
      },
      specs: {
        create: Object.entries(item.specs).map(([name, value], sortOrder) => ({ name, value, sortOrder })),
      },
      images: {
        create: [1, 2].map((view, sortOrder) => ({
          url: `/placeholders/${topCategory}-${view}.webp`,
          alt: `${item.name}, ${view === 1 ? 'front' : 'close-up'} (demo picture)`,
          width: 1200,
          height: 1200,
          sortOrder,
        })),
      },
      compatibility: { create: item.fits.map((fit) => parseFit(fit, models)) },
      variants: {
        create: options.map((name, index) => {
          const stock =
            index === 0
              ? item.stock - Math.floor(item.stock / options.length) * (options.length - 1)
              : Math.floor(item.stock / options.length);
          const suffix = options.length > 1 ? `-${index + 1}` : '';
          return {
            name,
            sortOrder: index,
            sku: `DEMO-${code}${suffix}`,
            partNumber: `DEMO-PN-${code}${suffix}`,
            regularPaisa: rupees(item.was ?? item.price),
            salePaisa: item.was ? rupees(item.price) : null,
            pricePaisa: rupees(item.price),
            compareAtPaisa: item.was ? rupees(item.was) : null,
            stock,
            stockMovements: stock
              ? { create: { change: stock, reason: 'OPENING' as const, note: 'Demo stock' } }
              : undefined,
          };
        }),
      },
    },
  });
}

// Sample reviews so the review layout can be tested. Each is plainly marked as a sample.
const DEMO_REVIEWS: {
  product: string;
  rating: number;
  title: string;
  photos?: boolean;
  verified?: boolean;
}[] = [
  {
    product: 'Iridium Spark Plug Set (4 pcs)',
    rating: 5,
    title: 'Sample review',
    verified: true,
    photos: true,
  },
  { product: 'Iridium Spark Plug Set (4 pcs)', rating: 4, title: 'Sample review' },
  { product: 'Iridium Spark Plug Set (4 pcs)', rating: 5, title: 'Sample review' },
  { product: 'Front Ceramic Brake Pads', rating: 5, title: 'Sample review', photos: true },
  { product: 'Front Ceramic Brake Pads', rating: 3, title: 'Sample review' },
  { product: 'H4 LED Headlight Bulb Pair, 6000K', rating: 4, title: 'Sample review', verified: true },
  { product: 'Leatherette Seat Cover Set', rating: 5, title: 'Sample review' },
  { product: 'Fully Synthetic Engine Oil 5W-30, 4 L', rating: 4, title: 'Sample review' },
  { product: '9-inch Android Panel, 4 GB / 64 GB', rating: 4, title: 'Sample review' },
];

async function seedDemoReviews() {
  if (await db.review.count({ where: { customer: { phone: { startsWith: 'DEMO-' } } } })) return;

  for (const [index, review] of DEMO_REVIEWS.entries()) {
    const product = await db.product.findUnique({
      where: { slug: slugify(review.product) },
      select: {
        id: true,
        name: true,
        variants: { take: 1, select: { id: true, sku: true, pricePaisa: true } },
      },
    });
    if (!product) continue;
    const phone = `DEMO-${String(index + 1).padStart(4, '0')}`;
    const customer = await db.customer.create({
      data: { name: `Demo customer ${index + 1}`, phone, isDemo: true },
    });

    // A verified buyer needs an order. Demo orders are created already deleted, so no list or report counts them.
    let orderItemId: string | undefined;
    const variant = product.variants[0];
    if (review.verified && variant) {
      const order = await db.order.create({
        data: {
          number: `DEMO-${phone}`,
          customerId: customer.id,
          contactName: customer.name,
          contactPhone: phone,
          status: 'DELIVERED',
          paymentMethod: 'COD',
          paymentStatus: 'PAID',
          deliveryMethod: 'PICKUP',
          subtotalPaisa: variant.pricePaisa,
          totalPaisa: variant.pricePaisa,
          idempotencyKey: `demo-${phone}`,
          deletedAt: new Date(),
          items: {
            create: {
              variantId: variant.id,
              name: product.name,
              sku: variant.sku,
              unitPricePaisa: variant.pricePaisa,
              quantity: 1,
            },
          },
        },
        select: { items: { select: { id: true } } },
      });
      orderItemId = order.items[0]?.id;
    }

    await db.review.create({
      data: {
        productId: product.id,
        customerId: customer.id,
        orderItemId,
        rating: review.rating,
        title: review.title,
        body: 'This is a sample review added with the demo products to test the layout. It is not from a real customer.',
        status: 'APPROVED',
        images: review.photos
          ? {
              create: [
                {
                  url: '/placeholders/engine-parts-2.webp',
                  alt: 'Sample review photo',
                  width: 1200,
                  height: 1200,
                },
              ],
            }
          : undefined,
      },
    });
  }
}

async function main(admin: z.infer<typeof adminSchema>) {
  await seedOwner(admin);
  const categories = await seedCategories();
  await seedCategoryContent();
  const models = await seedVehicles();
  await seedServices();

  if (process.env.SEED_DEMO !== 'false') {
    const install = await db.service.findUnique({ where: { slug: 'decoration' } });
    for (const [index, item] of DEMO_PRODUCTS.entries())
      await seedProduct(item, index + 1, categories, models, install?.id);
    await seedDemoReviews();
    await seedSampleShipping();
    await seedSamplePayments();
    await seedSampleCoupons();
    await seedSampleSettings();
    await seedDemoServices();
    await seedDemoOil(models);
  }

  const [owners, categoryCount, makes, modelCount, products, reviews] = await Promise.all([
    db.user.count({ where: { role: 'OWNER' } }),
    db.category.count(),
    db.vehicleMake.count(),
    db.vehicleModel.count(),
    db.product.count({ where: { isDemo: true } }),
    db.review.count(),
  ]);
  console.log({
    owners,
    categories: categoryCount,
    makes,
    models: modelCount,
    demoProducts: products,
    reviews,
  });
}

try {
  await main(env.data);
} finally {
  await db.$disconnect();
}
