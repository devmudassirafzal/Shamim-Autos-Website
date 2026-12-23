import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { formatPaisa } from '@/lib/money';
import {
  crossCheck,
  groupRows,
  IMPORT_FIELDS,
  type Lookups,
  type ParsedRow,
  type RawRow,
  textToRichText,
  validateRow,
} from '@/lib/product-import';
import { slugify } from '@/lib/utils';
import { db } from '../db';
import { storeImageFromUrl, type StoredImage } from '../private-files';
import { logActivity } from './activity';
import { refreshSalePrices } from './prices';
import { freeSlug } from './products';

/** Categories, brands and cars, keyed the way an import file names them. Sent to the browser for the preview. */
export async function importLookups() {
  const [categories, brands, makes] = await Promise.all([
    db().category.findMany({ select: { id: true, name: true, path: true } }),
    db().brand.findMany({ select: { id: true, name: true } }),
    db().vehicleMake.findMany({
      select: { name: true, models: { select: { id: true, name: true, yearFrom: true, yearTo: true } } },
    }),
  ]);
  const byName = new Map<string, string[]>();
  for (const category of categories)
    byName.set(category.name.toLowerCase(), [
      ...(byName.get(category.name.toLowerCase()) ?? []),
      category.id,
    ]);
  const categoryEntries: [string, string][] = categories.map((category) => [
    category.path.toLowerCase(),
    category.id,
  ]);
  // A name works too, when only one category has it.
  for (const [name, ids] of byName)
    if (ids.length === 1 && !categoryEntries.some(([key]) => key === name))
      categoryEntries.push([name, ids[0]!]);
  return {
    categories: categoryEntries,
    brands: brands.map((brand): [string, string] => [brand.name.toLowerCase(), brand.id]),
    models: makes.flatMap((make) =>
      make.models.map((model): [string, { id: string; yearFrom: number; yearTo: number | null }] => [
        `${make.name} ${model.name}`.toLowerCase().replace(/\s+/g, ' '),
        { id: model.id, yearFrom: model.yearFrom, yearTo: model.yearTo },
      ]),
    ),
  };
}
export type LookupData = Awaited<ReturnType<typeof importLookups>>;

export const toLookups = (data: LookupData): Lookups => ({
  categories: new Map(data.categories),
  brands: new Map(data.brands),
  models: new Map(data.models),
});

/** SKUs already in the shop, so the preview can say "update" or "create". */
export async function existingSkus(skus: string[]) {
  if (!skus.length) return [];
  const rows = await db().productVariant.findMany({
    where: { sku: { in: skus, mode: 'insensitive' } },
    select: { sku: true },
  });
  return rows.map((row) => row.sku.toUpperCase());
}

export type GroupOutcome = {
  lines: number[];
  name: string;
  result: 'created' | 'updated' | 'failed';
  notes: string[];
};

async function brandId(name: string | null, cache: Map<string, string>) {
  if (!name) return null;
  const key = name.toLowerCase();
  if (cache.has(key)) return cache.get(key)!;
  const slug = slugify(name) || `brand-${Date.now()}`;
  const brand = await db().brand.upsert({
    where: { name },
    update: {},
    create: { name, slug: await freeBrandSlug(slug) },
    select: { id: true },
  });
  cache.set(key, brand.id);
  return brand.id;
}

async function freeBrandSlug(slug: string) {
  const taken = new Set(
    (await db().brand.findMany({ where: { slug: { startsWith: slug } }, select: { slug: true } })).map(
      (row) => row.slug,
    ),
  );
  if (!taken.has(slug)) return slug;
  for (let n = 2; ; n++) if (!taken.has(`${slug}-${n}`)) return `${slug}-${n}`;
}

/**
 * Imports one chunk of rows. Each product is saved in its own transaction, so one bad row never stops the rest.
 * The rows are checked again here: the browser's check is only a preview.
 */
export async function importRows(
  raw: { line: number; values: RawRow }[],
  userId: string,
): Promise<GroupOutcome[]> {
  const lookups = toLookups(await importLookups());
  const results = crossCheck(raw.map(({ line, values }) => validateRow(values, line, lookups)));
  const outcomes: GroupOutcome[] = results
    .filter((result) => !result.row)
    .map((result) => ({
      lines: [result.line],
      name: result.name || result.sku,
      result: 'failed',
      notes: result.errors,
    }));
  const brandCache = new Map(lookups.brands);
  const pictureCache = new Map<string, Promise<StoredImage>>();
  let created = 0;
  let updated = 0;

  for (const group of groupRows(results.flatMap((result) => (result.row ? [result.row] : [])))) {
    const head = group[0]!;
    const notes: string[] = [];
    const lines = group.map((row) => row.line);
    try {
      // Pictures are fetched before the transaction: downloads are slow and must not hold database locks.
      const links = group.find((row) => row.images)?.images ?? null;
      let pictures: StoredImage[] | null = null;
      if (links) {
        pictures = [];
        for (const url of links) {
          if (!pictureCache.has(url)) pictureCache.set(url, storeImageFromUrl('products', url));
          try {
            pictures.push(await pictureCache.get(url)!);
          } catch (error) {
            notes.push(
              `Picture ${url.slice(0, 60)} skipped: ${error instanceof Error ? error.message : 'it could not be downloaded'}`,
            );
          }
        }
      }
      const brand = await brandId(group.find((row) => row.brand)?.brand ?? null, brandCache);
      const result = await saveGroup(group, { pictures, brand, userId, notes });
      if (result === 'created') created++;
      else updated++;
      outcomes.push({ lines, name: head.name, result, notes });
    } catch (error) {
      console.error('Import row failed', error);
      outcomes.push({
        lines,
        name: head.name,
        result: 'failed',
        notes: ['This product could not be saved. Check the row and try again.'],
      });
    }
  }

  if (created || updated)
    await logActivity({
      userId,
      action: 'import',
      entity: 'products',
      details: { created, updated, failed: outcomes.filter((item) => item.result === 'failed').length },
    });
  return outcomes.sort((a, b) => a.lines[0]! - b.lines[0]!);
}

async function saveGroup(
  group: ParsedRow[],
  {
    pictures,
    brand,
    userId,
    notes,
  }: { pictures: StoredImage[] | null; brand: string | null; userId: string; notes: string[] },
): Promise<'created' | 'updated'> {
  const head = group[0]!;
  const pick = <K extends keyof ParsedRow>(key: K) => group.find((row) => row[key] !== null)?.[key] ?? null;

  return db().$transaction(
    async (tx) => {
      const existingVariants = await tx.productVariant.findMany({
        where: { sku: { in: group.map((row) => row.sku), mode: 'insensitive' } },
        select: { id: true, sku: true, stock: true, productId: true },
      });
      const bySku = new Map(existingVariants.map((variant) => [variant.sku.toUpperCase(), variant]));
      let productId =
        existingVariants[0]?.productId ??
        (await tx.product.findUnique({ where: { slug: head.slug }, select: { id: true } }))?.id ??
        null;
      const isNew = !productId;

      let status = pick('status');
      const hasPictures = pictures
        ? pictures.length > 0
        : productId
          ? (await tx.productImage.count({ where: { productId } })) > 0
          : false;
      if (status === 'ACTIVE' && !hasPictures) {
        status = 'DRAFT';
        notes.push('Saved as a draft: a product needs a picture before it is published.');
      }
      const description = pick('description');
      const fields: Prisma.ProductUncheckedUpdateInput = {
        name: head.name,
        categoryId: head.categoryId,
        ...(brand ? { brandId: brand } : {}),
        ...(status ? { status } : {}),
        ...(pick('featured') !== null ? { isFeatured: pick('featured')! } : {}),
        ...(pick('condition') ? { condition: pick('condition')! } : {}),
        ...(pick('universal') !== null ? { isUniversal: pick('universal')! } : {}),
        ...(pick('summary') !== null ? { summary: pick('summary') } : {}),
        ...(description !== null
          ? { description: textToRichText(description) as Prisma.InputJsonValue }
          : {}),
      };

      if (productId)
        await tx.product.update({ where: { id: productId }, data: { ...fields, deletedAt: null } });
      else {
        const product = await tx.product.create({
          data: {
            ...(fields as Prisma.ProductUncheckedCreateInput),
            slug: await freeSlug(head.slug, tx),
            status: status ?? 'DRAFT',
          },
          select: { id: true },
        });
        productId = product.id;
      }

      const touched: string[] = [];
      const order = await tx.productVariant.count({ where: { productId } });
      for (const [index, row] of group.entries()) {
        const old = bySku.get(row.sku.toUpperCase());
        const values = {
          name: row.option,
          partNumber: row.partNumber,
          regularPaisa: row.pricePaisa,
          pricePaisa: row.pricePaisa,
          salePaisa: row.salePaisa,
          // A sale from a file runs until it is removed; dates are set in the product form.
          saleStartsAt: null,
          saleEndsAt: null,
          ...(row.costPaisa !== null ? { costPaisa: row.costPaisa } : {}),
          ...(row.lowStockAt !== null ? { lowStockAt: row.lowStockAt } : {}),
          ...(row.weightGrams !== null ? { weightGrams: row.weightGrams } : {}),
        };
        if (old) {
          if (old.productId !== productId)
            notes.push(`SKU ${row.sku} belongs to another product and was updated there.`);
          await tx.productVariant.update({
            where: { id: old.id },
            data: { ...values, ...(row.stock !== null ? { stock: row.stock } : {}) },
          });
          if (row.stock !== null && row.stock !== old.stock)
            await tx.stockMovement.create({
              data: {
                variantId: old.id,
                change: row.stock - old.stock,
                reason: 'ADJUSTMENT',
                userId,
                note: 'Import',
              },
            });
          touched.push(old.id);
        } else {
          const variant = await tx.productVariant.create({
            data: { ...values, sku: row.sku, productId, stock: row.stock ?? 0, sortOrder: order + index },
          });
          if (row.stock)
            await tx.stockMovement.create({
              data: { variantId: variant.id, change: row.stock, reason: 'OPENING', userId, note: 'Import' },
            });
          touched.push(variant.id);
        }
      }

      const specs = pick('specs');
      if (specs) {
        await tx.productSpec.deleteMany({ where: { productId } });
        const unique = [...new Map(specs.map((spec) => [spec.name.toLowerCase(), spec])).values()];
        await tx.productSpec.createMany({
          data: unique.map((spec, index) => ({ productId: productId!, ...spec, sortOrder: index })),
        });
      }
      const fits = pick('fits');
      if (fits) {
        await tx.productCompatibility.deleteMany({ where: { productId } });
        await tx.productCompatibility.createMany({
          data: fits.map((fit) => ({ productId: productId!, ...fit })),
        });
      }
      if (pictures?.length) {
        await tx.productImage.deleteMany({ where: { productId } });
        await tx.productImage.createMany({
          data: pictures.map((picture, index) => ({
            productId: productId!,
            url: picture.url,
            cloudinaryId: picture.cloudinaryId,
            alt: index ? `${head.name} – view ${index + 1}` : head.name,
            width: picture.width,
            height: picture.height,
            sortOrder: index,
          })),
        });
      }
      await refreshSalePrices(new Date(), tx, touched);
      return isNew ? 'created' : 'updated';
    },
    { timeout: 20_000 },
  );
}

const yes = (value: boolean) => (value ? 'yes' : 'no');
const rupees = (paisa: number | null) =>
  paisa === null ? '' : formatPaisa(paisa).replace(/^Rs /, '').replace(/,/g, '');
const STATUS_TEXT = { ACTIVE: 'published', DRAFT: 'draft', ARCHIVED: 'archived' } as const;

/** Products as import rows, so an export can be edited and imported again. */
export async function exportRows(where: Prisma.ProductWhereInput, withCost: boolean) {
  const products = await db().product.findMany({
    where,
    orderBy: { name: 'asc' },
    include: {
      category: { select: { path: true } },
      brand: { select: { name: true } },
      variants: { orderBy: { sortOrder: 'asc' } },
      images: { orderBy: { sortOrder: 'asc' }, select: { url: true } },
      specs: { orderBy: { sortOrder: 'asc' } },
      compatibility: { include: { model: { select: { name: true, make: { select: { name: true } } } } } },
    },
  });
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');
  const header = IMPORT_FIELDS.filter((field) => withCost || field.key !== 'cost').map(
    (field) => field.label,
  );
  const rows = products.flatMap((product) =>
    product.variants.map((variant) => {
      const row: Record<string, string> = {
        sku: variant.sku,
        name: product.name,
        slug: product.slug,
        option: variant.name,
        category: product.category.path,
        brand: product.brand?.name ?? '',
        partNumber: variant.partNumber ?? '',
        price: rupees(variant.regularPaisa),
        salePrice: rupees(variant.salePaisa),
        cost: rupees(variant.costPaisa),
        stock: String(variant.stock),
        lowStockAt: String(variant.lowStockAt),
        weightGrams: variant.weightGrams === null ? '' : String(variant.weightGrams),
        status: STATUS_TEXT[product.status],
        featured: yes(product.isFeatured),
        condition: product.condition.toLowerCase(),
        universal: yes(product.isUniversal),
        fits: product.compatibility
          .map((fit) => `${fit.model.make.name} ${fit.model.name} ${fit.yearFrom}-${fit.yearTo ?? ''}`)
          .join(' | '),
        summary: product.summary ?? '',
        description: richToText(product.description),
        specs: product.specs.map((spec) => `${spec.name}: ${spec.value}`).join(' | '),
        images: product.images
          .map((image) => (image.url.startsWith('/') ? `${site}${image.url}` : image.url))
          .join(' | '),
      };
      return IMPORT_FIELDS.filter((field) => withCost || field.key !== 'cost').map(
        (field) => row[field.key] ?? '',
      );
    }),
  );
  return [header, ...rows];
}

type Node = { type?: string; text?: string; content?: Node[] };
function richToText(doc: unknown): string {
  const node = doc as Node | null;
  if (!node) return '';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  const inner = (node.content ?? []).map(richToText);
  if (node.type === 'doc') return inner.join('\n\n');
  if (node.type === 'listItem') return `- ${inner.join(' ')}`;
  if (node.type === 'bulletList' || node.type === 'orderedList') return inner.join('\n');
  return inner.join('');
}
