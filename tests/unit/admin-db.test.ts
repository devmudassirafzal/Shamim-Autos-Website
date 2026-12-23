// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { rupees } from '@/lib/money';
import { saveTree } from '@/server/admin/categories';
import { removeDemoData } from '@/server/admin/demo';
import { changeStock, StockChanged } from '@/server/admin/inventory';
import { db } from '@/server/db';

// Runs against the database in DATABASE_URL. Records it makes are removed again; the demo removal runs in a
// transaction that is rolled back, so the demo data stays for the browser tests.
const mark = `admintest-${randomUUID().slice(0, 8)}`;

class Rollback extends Error {}

describe.skipIf(!process.env.DATABASE_URL)('admin changes in the database', () => {
  let userId: string;
  let categoryId: string;

  beforeAll(async () => {
    const user =
      (await db().user.findFirst({ where: { role: 'OWNER' } })) ??
      (await db().user.create({
        data: { email: `${mark}@example.test`, name: 'Test owner', role: 'OWNER' },
      }));
    userId = user.id;
    categoryId = (await db().category.findFirstOrThrow({ where: { path: 'spare-parts' } })).id;
  });

  afterAll(async () => {
    await db().product.deleteMany({ where: { slug: { startsWith: mark } } });
    await db().category.deleteMany({ where: { slug: { startsWith: mark } } });
    await db().user.deleteMany({ where: { email: `${mark}@example.test` } });
  });

  const product = (stock: number, extra: { brandId?: string } = {}) =>
    db().product.create({
      data: {
        name: `${mark} part`,
        slug: `${mark}-${randomUUID().slice(0, 6)}`,
        categoryId,
        ...extra,
        variants: {
          create: {
            sku: `${mark}-${randomUUID().slice(0, 6)}`.toUpperCase(),
            regularPaisa: rupees(500),
            pricePaisa: rupees(500),
            stock,
            stockMovements: { create: { change: stock, reason: 'OPENING' } },
          },
        },
      },
      include: { variants: true },
    });

  it('changes stock with a movement, and refuses when stock moved meanwhile', async () => {
    const { variants } = await product(3);
    const variantId = variants[0]!.id;
    await changeStock({ variantId, seen: 3, next: 10, reason: 'PURCHASE', note: 'Bill 42' }, userId);
    const after = await db().productVariant.findUniqueOrThrow({
      where: { id: variantId },
      include: { stockMovements: true },
    });
    expect(after.stock).toBe(10);
    expect(after.stockMovements.reduce((sum, row) => sum + row.change, 0)).toBe(10);
    expect(after.stockMovements.find((row) => row.reason === 'PURCHASE')).toMatchObject({
      change: 7,
      userId,
      note: 'Bill 42',
    });
    // Someone saw 3, but it is 10 now.
    await expect(
      changeStock({ variantId, seen: 3, next: 1, reason: 'ADJUSTMENT', note: null }, userId),
    ).rejects.toBeInstanceOf(StockChanged);
    expect((await db().productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock).toBe(10);
  });

  it('rebuilds web addresses when a category moves', async () => {
    const top = await db().category.create({
      data: { name: `${mark} top`, slug: `${mark}-top`, path: `${mark}-top`, type: 'PARTS' },
    });
    const child = await db().category.create({
      data: {
        name: `${mark} child`,
        slug: `${mark}-child`,
        path: `${mark}-top/${mark}-child`,
        type: 'PARTS',
        parentId: top.id,
      },
    });
    const all = await db().category.findMany({ select: { id: true, parentId: true, sortOrder: true } });
    // Move the child under spare-parts and make the old top a child of the moved one.
    const placements = all.map((row) =>
      row.id === child.id
        ? { ...row, parentId: categoryId }
        : row.id === top.id
          ? { ...row, parentId: child.id }
          : row,
    );
    await saveTree(placements, userId);
    const [movedChild, movedTop] = await Promise.all([
      db().category.findUniqueOrThrow({ where: { id: child.id } }),
      db().category.findUniqueOrThrow({ where: { id: top.id } }),
    ]);
    expect(movedChild.path).toBe(`spare-parts/${mark}-child`);
    expect(movedTop.path).toBe(`spare-parts/${mark}-child/${mark}-top`);
    // A loop is refused and nothing changes.
    const loop = placements.map((row) => (row.id === child.id ? { ...row, parentId: top.id } : row));
    await expect(saveTree(loop, userId)).rejects.toThrow(/inside itself/);
    expect((await db().category.findUniqueOrThrow({ where: { id: child.id } })).parentId).toBe(categoryId);
  });

  it('removes demo records but keeps a demo brand that a real product uses', async () => {
    const demoBefore = await db().product.count({ where: { isDemo: true } });
    const demoBrand = await db().brand.findFirst({ where: { isDemo: true } });
    let counts: Awaited<ReturnType<typeof removeDemoData>> | undefined;
    await db()
      .$transaction(
        async (tx) => {
          if (demoBrand)
            await tx.product.create({
              data: { name: `${mark} real`, slug: `${mark}-real`, categoryId, brandId: demoBrand.id },
            });
          counts = await removeDemoData(userId, tx);
          expect(await tx.product.count({ where: { isDemo: true } })).toBe(0);
          expect(await tx.customer.count({ where: { isDemo: true } })).toBe(0);
          expect(await tx.brand.count({ where: { isDemo: true } })).toBe(0);
          if (demoBrand)
            expect(await tx.brand.findUnique({ where: { id: demoBrand.id } })).toMatchObject({
              isDemo: false,
            });
          throw new Rollback();
        },
        { timeout: 60_000 },
      )
      .catch((error) => {
        if (!(error instanceof Rollback)) throw error;
      });
    expect(counts?.products).toBe(demoBefore);
    if (demoBrand) expect(counts?.brandsKept).toBeGreaterThanOrEqual(1);
    // Rolled back: the demo data is still there.
    expect(await db().product.count({ where: { isDemo: true } })).toBe(demoBefore);
  });
});
