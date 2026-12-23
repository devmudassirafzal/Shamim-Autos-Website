import 'server-only';
import { db } from '../db';
import type { Tx } from '../orders';
import { logActivity } from './activity';

// Sample records from the seed carry isDemo. "Remove demo data" deletes them in one go, once the owner has
// added real products. Orders keep their own copy of names, SKUs and prices, so their history is safe.

export async function demoCounts() {
  const [products, brands, customers, coupons, packages, addons, gallery, lookbook, oil, reviews] =
    await Promise.all([
      db().product.count({ where: { isDemo: true } }),
      db().brand.count({ where: { isDemo: true } }),
      db().customer.count({ where: { isDemo: true } }),
      db().coupon.count({ where: { isDemo: true } }),
      db().servicePackage.count({ where: { isDemo: true } }),
      db().serviceAddon.count({ where: { isDemo: true } }),
      db().serviceGalleryItem.count({ where: { isDemo: true } }),
      db().lookbookItem.count({ where: { isDemo: true } }),
      db().oilRecommendation.count({ where: { isDemo: true } }),
      db().review.count({ where: { OR: [{ product: { isDemo: true } }, { customer: { isDemo: true } }] } }),
    ]);
  return { products, brands, customers, coupons, packages, addons, gallery, lookbook, oil, reviews };
}
export type DemoCounts = Awaited<ReturnType<typeof demoCounts>>;

/** Deletes every demo record. Pass `tx` to run inside a transaction of your own (tests roll it back). */
export async function removeDemoData(userId: string, outer?: Tx) {
  const run = async (tx: Tx) => {
    const lookbook = await tx.lookbookItem.deleteMany({ where: { isDemo: true } });
    const oil = await tx.oilRecommendation.deleteMany({ where: { isDemo: true } });
    const gallery = await tx.serviceGalleryItem.deleteMany({ where: { isDemo: true } });
    const packages = await tx.servicePackage.deleteMany({ where: { isDemo: true } });
    const addons = await tx.serviceAddon.deleteMany({ where: { isDemo: true } });
    const coupons = await tx.coupon.deleteMany({ where: { isDemo: true } });
    // Variants, pictures, stock history, reviews and cart lines go with their product.
    const products = await tx.product.deleteMany({ where: { isDemo: true } });
    const customers = await tx.customer.deleteMany({ where: { isDemo: true } });
    // A demo brand that real products now use stays, as a normal brand.
    const kept = await tx.brand.updateMany({
      where: { isDemo: true, products: { some: {} } },
      data: { isDemo: false },
    });
    const brands = await tx.brand.deleteMany({ where: { isDemo: true } });
    const counts = {
      products: products.count,
      brands: brands.count,
      brandsKept: kept.count,
      customers: customers.count,
      coupons: coupons.count,
      packages: packages.count,
      addons: addons.count,
      gallery: gallery.count,
      lookbook: lookbook.count,
      oil: oil.count,
    };
    await logActivity({ userId, action: 'remove-demo', entity: 'demo', details: counts }, tx);
    return counts;
  };
  return outer ? run(outer) : db().$transaction(run, { timeout: 60_000 });
}
