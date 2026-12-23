import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { ProductStatus } from '@/generated/prisma/enums';
import { toPakistanInput } from '@/lib/admin-format';
import { formatPaisa, rupeesInput } from '@/lib/money';
import { adjustPrice, type PriceChange } from '@/lib/pricing';
import { cleanRichText } from '@/lib/rich-text';
import type { ProductData, ProductInput } from '@/schemas/admin-product';
import { db } from '../db';
import type { Tx } from '../orders';
import { logActivity } from './activity';
import { refreshSalePrices } from './prices';

// Everything the products admin reads and writes. Actions in src/actions/admin-products.ts check the role
// and the form, then call these.

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

export const PRODUCT_SORTS = {
  updated: { label: 'Recently changed', order: { updatedAt: 'desc' } },
  newest: { label: 'Newest', order: { createdAt: 'desc' } },
  name: { label: 'Name A–Z', order: { name: 'asc' } },
  'name-desc': { label: 'Name Z–A', order: { name: 'desc' } },
  sold: { label: 'Best selling', order: { soldCount: 'desc' } },
} as const satisfies Record<string, { label: string; order: Prisma.ProductOrderByWithRelationInput }>;
export type ProductSort = keyof typeof PRODUCT_SORTS;

export const PRODUCT_PAGE_SIZES = [25, 50, 100] as const;

export const productFilters = (params: Params) => {
  const sort = one(params.sort);
  const size = Number(one(params.size));
  return {
    q: one(params.q),
    status: one(params.status) as ProductStatus | 'DELETED' | undefined,
    category: one(params.category),
    brand: one(params.brand),
    stock: one(params.stock) as 'low' | 'out' | undefined,
    featured: one(params.featured) === '1',
    sort: (sort && sort in PRODUCT_SORTS ? sort : 'updated') as ProductSort,
    page: Math.max(1, Number(one(params.page)) || 1),
    size: (PRODUCT_PAGE_SIZES as readonly number[]).includes(size) ? size : 25,
  };
};
export type ProductFilters = ReturnType<typeof productFilters>;

/** Category ids under a category, itself included. */
async function categoryAndBelow(id: string) {
  const root = await db().category.findUnique({ where: { id }, select: { path: true } });
  if (!root) return [id];
  const rows = await db().category.findMany({
    where: { OR: [{ id }, { path: { startsWith: `${root.path}/` } }] },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

/** Products with low or no stock in any option, found with SQL because Prisma cannot compare two columns in a relation filter. */
async function productIdsByStock(kind: 'low' | 'out') {
  const rows =
    kind === 'out'
      ? await db().$queryRaw<{ id: string }[]>`
          SELECT p.id FROM "Product" p WHERE p."deletedAt" IS NULL
          AND NOT EXISTS (SELECT 1 FROM "ProductVariant" v WHERE v."productId" = p.id AND v."isActive" AND v.stock > 0)`
      : await db().$queryRaw<{ id: string }[]>`
          SELECT DISTINCT v."productId" AS id FROM "ProductVariant" v
          JOIN "Product" p ON p.id = v."productId" AND p."deletedAt" IS NULL
          WHERE v."isActive" AND v.stock <= v."lowStockAt"`;
  return rows.map((row) => row.id);
}

export async function listProducts(filters: ProductFilters) {
  const where: Prisma.ProductWhereInput = {
    deletedAt: filters.status === 'DELETED' ? { not: null } : null,
    status: filters.status && filters.status !== 'DELETED' ? filters.status : undefined,
    brandId: filters.brand,
    isFeatured: filters.featured || undefined,
  };
  if (filters.category) where.categoryId = { in: await categoryAndBelow(filters.category) };
  if (filters.stock) where.id = { in: await productIdsByStock(filters.stock) };
  if (filters.q)
    where.OR = [
      { name: { contains: filters.q, mode: 'insensitive' } },
      { variants: { some: { sku: { contains: filters.q, mode: 'insensitive' } } } },
      { variants: { some: { partNumber: { contains: filters.q, mode: 'insensitive' } } } },
    ];

  const [rows, total] = await Promise.all([
    db().product.findMany({
      where,
      orderBy: [PRODUCT_SORTS[filters.sort].order, { id: 'asc' }],
      skip: (filters.page - 1) * filters.size,
      take: filters.size,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        isFeatured: true,
        isDemo: true,
        deletedAt: true,
        updatedAt: true,
        category: { select: { name: true } },
        brand: { select: { name: true } },
        images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true, alt: true } },
        variants: {
          orderBy: { sortOrder: 'asc' },
          select: {
            sku: true,
            pricePaisa: true,
            compareAtPaisa: true,
            stock: true,
            lowStockAt: true,
            isActive: true,
          },
        },
      },
    }),
    db().product.count({ where }),
  ]);

  return {
    total,
    pages: Math.max(1, Math.ceil(total / filters.size)),
    rows: rows.map((product) => {
      const live = product.variants.filter((variant) => variant.isActive);
      const prices = live.map((variant) => variant.pricePaisa);
      const stock = live.reduce((sum, variant) => sum + variant.stock, 0);
      return {
        id: product.id,
        name: product.name,
        slug: product.slug,
        status: product.status,
        deleted: Boolean(product.deletedAt),
        isFeatured: product.isFeatured,
        isDemo: product.isDemo,
        updatedAt: product.updatedAt.toISOString(),
        category: product.category.name,
        brand: product.brand?.name ?? null,
        image: product.images[0] ?? null,
        sku: product.variants[0]?.sku ?? '',
        options: product.variants.length,
        priceFrom: prices.length ? Math.min(...prices) : null,
        priceTo: prices.length ? Math.max(...prices) : null,
        onSale: live.some((variant) => variant.compareAtPaisa),
        stock,
        low: live.some((variant) => variant.stock <= variant.lowStockAt),
      };
    }),
  };
}
export type ProductRow = Awaited<ReturnType<typeof listProducts>>['rows'][number];

/** Categories in tree order, with their depth, for pickers. */
export async function categoryOptions() {
  const rows = await db().category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, parentId: true, type: true, path: true, isActive: true },
  });
  const byParent = new Map<string | null, typeof rows>();
  for (const row of rows) byParent.set(row.parentId, [...(byParent.get(row.parentId) ?? []), row]);
  const out: {
    id: string;
    name: string;
    depth: number;
    type: string;
    path: string;
    isActive: boolean;
    hasChildren: boolean;
  }[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const row of byParent.get(parent) ?? []) {
      out.push({
        id: row.id,
        name: row.name,
        depth,
        type: row.type,
        path: row.path,
        isActive: row.isActive,
        hasChildren: byParent.has(row.id),
      });
      walk(row.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}
export type CategoryOption = Awaited<ReturnType<typeof categoryOptions>>[number];

export const brandOptions = () =>
  db().brand.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });

/** Every make, model and variant, for the compatibility picker. A few hundred rows at most. */
export async function vehicleOptions() {
  const makes = await db().vehicleMake.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: {
      id: true,
      name: true,
      models: {
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          yearFrom: true,
          yearTo: true,
          variants: { orderBy: { name: 'asc' }, select: { id: true, name: true } },
        },
      },
    },
  });
  return makes;
}
export type VehicleOptions = Awaited<ReturnType<typeof vehicleOptions>>;

/** A product as the form edits it: every value as typed text. */
export async function productForForm(
  id: string,
): Promise<(ProductInput & { deleted: boolean; isDemo: boolean }) | null> {
  const product = await db().product.findUnique({
    where: { id },
    include: {
      variants: { orderBy: { sortOrder: 'asc' } },
      images: { orderBy: { sortOrder: 'asc' } },
      specs: { orderBy: { sortOrder: 'asc' } },
      compatibility: { orderBy: [{ yearFrom: 'asc' }] },
      related: { orderBy: { sortOrder: 'asc' }, select: { relatedId: true } },
    },
  });
  if (!product) return null;
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    type:
      (await db().category.findUnique({ where: { id: product.categoryId }, select: { type: true } }))?.type ??
      'PARTS',
    categoryId: product.categoryId,
    brandId: product.brandId ?? '',
    condition: product.condition,
    status: product.status,
    isFeatured: product.isFeatured,
    summary: product.summary ?? '',
    description: product.description ?? null,
    videoUrl: product.videoUrl ?? '',
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      partNumber: variant.partNumber ?? '',
      price: rupeesInput(variant.regularPaisa),
      salePrice: rupeesInput(variant.salePaisa),
      saleStartsAt: toPakistanInput(variant.saleStartsAt),
      saleEndsAt: toPakistanInput(variant.saleEndsAt),
      cost: rupeesInput(variant.costPaisa),
      stock: String(variant.stock),
      lowStockAt: String(variant.lowStockAt),
      weightGrams: variant.weightGrams === null ? '' : String(variant.weightGrams),
      isActive: variant.isActive,
    })),
    images: product.images.map((image) => ({
      id: image.id,
      url: image.url,
      cloudinaryId: image.cloudinaryId ?? '',
      alt: image.alt,
      width: image.width,
      height: image.height,
    })),
    specs: product.specs.map((spec) => ({ name: spec.name, value: spec.value })),
    isUniversal: product.isUniversal,
    compatibility: product.compatibility.map((row) => ({
      modelId: row.modelId,
      vehicleVariantId: row.vehicleVariantId ?? '',
      yearFrom: row.yearFrom,
      yearTo: row.yearTo,
      note: row.note ?? '',
    })),
    relatedIds: product.related.map((row) => row.relatedId),
    seoTitle: product.seoTitle ?? '',
    seoDescription: product.seoDescription ?? '',
    deleted: Boolean(product.deletedAt),
    isDemo: product.isDemo,
  };
}

/** Names and pictures for a list of product ids, in that order. */
export async function productChips(ids: string[]) {
  if (!ids.length) return [];
  const rows = await db().product.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true } },
      variants: { take: 1, orderBy: { sortOrder: 'asc' }, select: { sku: true } },
    },
  });
  const byId = new Map(
    rows.map((row) => [
      row.id,
      { id: row.id, name: row.name, image: row.images[0]?.url ?? null, sku: row.variants[0]?.sku ?? '' },
    ]),
  );
  return ids.flatMap((id) => byId.get(id) ?? []);
}
export type ProductChip = Awaited<ReturnType<typeof productChips>>[number];

/** For the related-products and copy-compatibility pickers. */
export async function findProducts(q: string, exceptId?: string) {
  const text = q.trim();
  if (text.length < 2) return [];
  const rows = await db().product.findMany({
    where: {
      deletedAt: null,
      id: exceptId ? { not: exceptId } : undefined,
      OR: [
        { name: { contains: text, mode: 'insensitive' } },
        { variants: { some: { sku: { contains: text, mode: 'insensitive' } } } },
      ],
    },
    orderBy: { updatedAt: 'desc' },
    take: 8,
    select: {
      id: true,
      name: true,
      images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true } },
      variants: { take: 1, orderBy: { sortOrder: 'asc' }, select: { sku: true } },
      _count: { select: { compatibility: true } },
      isUniversal: true,
    },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    image: row.images[0]?.url ?? null,
    sku: row.variants[0]?.sku ?? '',
    fits: row.isUniversal
      ? 'Universal'
      : `${row._count.compatibility} car${row._count.compatibility === 1 ? '' : 's'}`,
  }));
}

export async function compatibilityOf(id: string) {
  const product = await db().product.findUnique({
    where: { id },
    select: {
      isUniversal: true,
      compatibility: {
        select: { modelId: true, vehicleVariantId: true, yearFrom: true, yearTo: true, note: true },
      },
    },
  });
  if (!product) return null;
  return {
    isUniversal: product.isUniversal,
    rows: product.compatibility.map((row) => ({
      ...row,
      vehicleVariantId: row.vehicleVariantId ?? '',
      note: row.note ?? '',
    })),
  };
}

export class Taken extends Error {
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
}

/** What the activity log keeps of a product: enough to see what changed, without the whole description. */
const snapshot = (data: ProductData) => ({
  name: data.name,
  slug: data.slug,
  status: data.status,
  categoryId: data.categoryId,
  brandId: data.brandId || null,
  featured: data.isFeatured,
  universal: data.isUniversal,
  cars: data.compatibility.length,
  pictures: data.images.length,
  options: data.variants
    .map(
      (variant) =>
        `${variant.sku}: ${formatPaisa(variant.price)}${variant.salePrice !== null ? ` (sale ${formatPaisa(variant.salePrice)})` : ''}, stock ${variant.stock}`,
    )
    .join('; '),
});

async function checkUnique(data: ProductData, tx: Tx) {
  const slug = await tx.product.findFirst({
    where: { slug: data.slug, id: data.id ? { not: data.id } : undefined },
    select: { id: true },
  });
  if (slug) throw new Taken('slug', 'Another product uses this web address.');
  const ids = data.variants.map((variant) => variant.id).filter(Boolean);
  const skus = await tx.productVariant.findMany({
    where: {
      sku: { in: data.variants.map((variant) => variant.sku), mode: 'insensitive' },
      id: { notIn: ids },
    },
    select: { sku: true },
  });
  if (skus.length) {
    const index = data.variants.findIndex((variant) =>
      skus.some((row) => row.sku.toUpperCase() === variant.sku.toUpperCase()),
    );
    throw new Taken(`variants.${index}.sku`, 'Another product uses this SKU.');
  }
}

/** Creates or updates a product with its options, pictures, specs, cars and related products, in one go. */
export async function saveProduct(
  data: ProductData,
  userId: string,
  { keepCost = false } = {},
): Promise<{ id: string; slug: string }> {
  return db().$transaction(
    async (tx) => {
      await checkUnique(data, tx);
      const before = data.id ? await productForForm(data.id) : null;
      if (data.id && !before) throw new Taken('', 'This product no longer exists.');

      const fields = {
        name: data.name,
        slug: data.slug,
        categoryId: data.categoryId,
        brandId: data.brandId || null,
        condition: data.condition,
        status: data.status,
        isFeatured: data.isFeatured,
        summary: data.summary || null,
        description: (cleanRichText(data.description) ?? undefined) as Prisma.InputJsonValue | undefined,
        videoUrl: data.videoUrl || null,
        isUniversal: data.isUniversal,
        seoTitle: data.seoTitle || null,
        seoDescription: data.seoDescription || null,
      };
      const product = data.id
        ? await tx.product.update({
            where: { id: data.id },
            data: {
              ...fields,
              description: fields.description ?? (null as unknown as Prisma.InputJsonValue),
            },
          })
        : await tx.product.create({ data: fields });

      // Options. Stock changes are written as movements, so the history always adds up.
      const existing = data.id
        ? await tx.productVariant.findMany({
            where: { productId: product.id },
            select: { id: true, stock: true },
          })
        : [];
      const kept = new Set(data.variants.map((variant) => variant.id).filter(Boolean));
      const removed = existing.filter((variant) => !kept.has(variant.id)).map((variant) => variant.id);
      if (removed.length) await tx.productVariant.deleteMany({ where: { id: { in: removed } } });

      for (const [index, variant] of data.variants.entries()) {
        const values = {
          name: variant.name,
          sku: variant.sku,
          partNumber: variant.partNumber || null,
          regularPaisa: variant.price,
          salePaisa: variant.salePrice,
          saleStartsAt: variant.saleStartsAt,
          saleEndsAt: variant.saleEndsAt,
          pricePaisa: variant.price,
          // Staff who may not see cost prices get an empty box; saving must not wipe what is there.
          ...(keepCost ? {} : { costPaisa: variant.cost }),
          lowStockAt: variant.lowStockAt,
          weightGrams: variant.weightGrams,
          isActive: variant.isActive,
          sortOrder: index,
        };
        const old = existing.find((row) => row.id === variant.id);
        if (old) {
          await tx.productVariant.update({
            where: { id: old.id },
            data: { ...values, stock: variant.stock },
          });
          if (variant.stock !== old.stock)
            await tx.stockMovement.create({
              data: {
                variantId: old.id,
                change: variant.stock - old.stock,
                reason: 'ADJUSTMENT',
                userId,
                note: 'Changed in the product form',
              },
            });
        } else {
          const created = await tx.productVariant.create({
            data: { ...values, productId: product.id, stock: variant.stock },
          });
          if (variant.stock)
            await tx.stockMovement.create({
              data: {
                variantId: created.id,
                change: variant.stock,
                reason: 'OPENING',
                userId,
                note: 'Opening stock',
              },
            });
        }
      }

      await tx.productImage.deleteMany({ where: { productId: product.id } });
      if (data.images.length)
        await tx.productImage.createMany({
          data: data.images.map((image, index) => ({
            productId: product.id,
            url: image.url,
            cloudinaryId: image.cloudinaryId || null,
            alt: image.alt,
            width: image.width,
            height: image.height,
            sortOrder: index,
          })),
        });

      await tx.productSpec.deleteMany({ where: { productId: product.id } });
      if (data.specs.length)
        await tx.productSpec.createMany({
          data: data.specs.map((spec, index) => ({
            productId: product.id,
            name: spec.name,
            value: spec.value,
            sortOrder: index,
          })),
        });

      await tx.productCompatibility.deleteMany({ where: { productId: product.id } });
      if (!data.isUniversal && data.compatibility.length)
        await tx.productCompatibility.createMany({
          data: data.compatibility.map((row) => ({
            productId: product.id,
            modelId: row.modelId,
            vehicleVariantId: row.vehicleVariantId || null,
            yearFrom: row.yearFrom,
            yearTo: row.yearTo,
            note: row.note || null,
          })),
          skipDuplicates: true,
        });

      await tx.productRelation.deleteMany({ where: { productId: product.id } });
      const related = [...new Set(data.relatedIds)].filter((id) => id !== product.id);
      if (related.length)
        await tx.productRelation.createMany({
          data: related.map((relatedId, index) => ({ productId: product.id, relatedId, sortOrder: index })),
          skipDuplicates: true,
        });

      const variantIds = (
        await tx.productVariant.findMany({ where: { productId: product.id }, select: { id: true } })
      ).map((row) => row.id);
      await refreshSalePrices(new Date(), tx, variantIds);

      const after = snapshot(data);
      if (before) {
        const { productSchema } = await import('@/schemas/admin-product');
        const parsed = productSchema.safeParse(before);
        await logActivity(
          {
            userId,
            action: 'update',
            entity: 'product',
            entityId: product.id,
            before: parsed.success ? snapshot(parsed.data) : {},
            after,
            details: { name: data.name },
          },
          tx,
        );
      } else
        await logActivity({ userId, action: 'create', entity: 'product', entityId: product.id, after }, tx);

      return { id: product.id, slug: product.slug };
    },
    { timeout: 20_000 },
  );
}

/** A free web address based on `slug`: "fog-lamp", then "fog-lamp-2", "fog-lamp-3"… */
export async function freeSlug(slug: string, tx: Tx = db()) {
  const taken = new Set(
    (await tx.product.findMany({ where: { slug: { startsWith: slug } }, select: { slug: true } })).map(
      (row) => row.slug,
    ),
  );
  if (!taken.has(slug)) return slug;
  for (let n = 2; ; n++) if (!taken.has(`${slug}-${n}`)) return `${slug}-${n}`;
}

/** A draft copy with new SKUs and no stock. */
export async function duplicateProduct(id: string, userId: string) {
  return db().$transaction(async (tx) => {
    const source = await tx.product.findUnique({
      where: { id },
      include: {
        variants: { orderBy: { sortOrder: 'asc' } },
        images: true,
        specs: true,
        compatibility: true,
        related: true,
      },
    });
    if (!source) return null;
    const slug = await freeSlug(`${source.slug}-copy`, tx);
    const skus = new Set(
      (
        await tx.productVariant.findMany({ where: { sku: { startsWith: 'COPY-' } }, select: { sku: true } })
      ).map((row) => row.sku),
    );
    const copySku = (sku: string) => {
      let candidate = `COPY-${sku}`;
      for (let n = 2; skus.has(candidate); n++) candidate = `COPY${n}-${sku}`;
      skus.add(candidate);
      return candidate;
    };
    const copy = await tx.product.create({
      data: {
        name: `${source.name} (copy)`,
        slug,
        categoryId: source.categoryId,
        brandId: source.brandId,
        installServiceId: source.installServiceId,
        summary: source.summary,
        description: source.description ?? undefined,
        videoUrl: source.videoUrl,
        condition: source.condition,
        status: 'DRAFT',
        isUniversal: source.isUniversal,
        seoTitle: source.seoTitle,
        seoDescription: source.seoDescription,
        variants: {
          create: source.variants.map((variant) => ({
            name: variant.name,
            sku: copySku(variant.sku),
            partNumber: variant.partNumber,
            options: variant.options ?? undefined,
            regularPaisa: variant.regularPaisa,
            salePaisa: variant.salePaisa,
            saleStartsAt: variant.saleStartsAt,
            saleEndsAt: variant.saleEndsAt,
            pricePaisa: variant.pricePaisa,
            compareAtPaisa: variant.compareAtPaisa,
            costPaisa: variant.costPaisa,
            stock: 0,
            lowStockAt: variant.lowStockAt,
            weightGrams: variant.weightGrams,
            isActive: variant.isActive,
            sortOrder: variant.sortOrder,
          })),
        },
        images: {
          create: source.images.map(({ url, cloudinaryId, alt, width, height, sortOrder }) => ({
            url,
            cloudinaryId,
            alt,
            width,
            height,
            sortOrder,
          })),
        },
        specs: { create: source.specs.map(({ name, value, sortOrder }) => ({ name, value, sortOrder })) },
        compatibility: {
          create: source.compatibility.map(({ modelId, vehicleVariantId, yearFrom, yearTo, note }) => ({
            modelId,
            vehicleVariantId,
            yearFrom,
            yearTo,
            note,
          })),
        },
        related: { create: source.related.map(({ relatedId, sortOrder }) => ({ relatedId, sortOrder })) },
      },
    });
    await logActivity(
      {
        userId,
        action: 'duplicate',
        entity: 'product',
        entityId: copy.id,
        details: { name: copy.name, from: source.name },
      },
      tx,
    );
    return copy.id;
  });
}

export type BulkOperation =
  | { op: 'publish' | 'unpublish' | 'delete' | 'restore' | 'feature' | 'unfeature' }
  | { op: 'category'; categoryId: string }
  | ({ op: 'price' } & PriceChange);

/** One change to many products at once. Returns how many changed. */
export async function bulkUpdateProducts(ids: string[], change: BulkOperation, userId: string) {
  return db().$transaction(
    async (tx) => {
      const live = { id: { in: ids }, deletedAt: null };
      let count = 0;
      switch (change.op) {
        case 'publish': {
          // A product without pictures stays a draft: the form asks for one before publishing too.
          count = (
            await tx.product.updateMany({
              where: { ...live, images: { some: {} } },
              data: { status: 'ACTIVE' },
            })
          ).count;
          break;
        }
        case 'unpublish':
          count = (await tx.product.updateMany({ where: live, data: { status: 'DRAFT' } })).count;
          break;
        case 'delete':
          count = (
            await tx.product.updateMany({ where: live, data: { deletedAt: new Date(), isFeatured: false } })
          ).count;
          break;
        case 'restore':
          count = (
            await tx.product.updateMany({
              where: { id: { in: ids }, deletedAt: { not: null } },
              data: { deletedAt: null, status: 'DRAFT' },
            })
          ).count;
          break;
        case 'feature':
        case 'unfeature':
          count = (
            await tx.product.updateMany({ where: live, data: { isFeatured: change.op === 'feature' } })
          ).count;
          break;
        case 'category':
          count = (await tx.product.updateMany({ where: live, data: { categoryId: change.categoryId } }))
            .count;
          break;
        case 'price': {
          const variants = await tx.productVariant.findMany({
            where: { product: live },
            select: { id: true, regularPaisa: true, salePaisa: true },
          });
          for (const variant of variants) {
            const regularPaisa = adjustPrice(variant.regularPaisa, change);
            // A sale moves with the price, so the discount stays the same.
            const salePaisa =
              variant.salePaisa === null
                ? null
                : Math.min(adjustPrice(variant.salePaisa, change), regularPaisa - 100);
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { regularPaisa, salePaisa: salePaisa !== null && salePaisa >= 100 ? salePaisa : null },
            });
          }
          await refreshSalePrices(
            new Date(),
            tx,
            variants.map((variant) => variant.id),
          );
          count = new Set(
            (
              await tx.productVariant.findMany({
                where: { id: { in: variants.map((v) => v.id) } },
                select: { productId: true },
              })
            ).map((row) => row.productId),
          ).size;
          break;
        }
      }
      if (count)
        await logActivity(
          {
            userId,
            action:
              change.op === 'delete'
                ? 'delete'
                : change.op === 'restore'
                  ? 'restore'
                  : change.op === 'publish'
                    ? 'publish'
                    : change.op === 'unpublish'
                      ? 'unpublish'
                      : 'update',
            entity: 'products',
            details: { ...change, count, ids },
          },
          tx,
        );
      return count;
    },
    { timeout: 30_000 },
  );
}
