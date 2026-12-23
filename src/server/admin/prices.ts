import 'server-only';
import { db } from '../db';
import type { Tx } from '../orders';

// Variants keep their price "now" in pricePaisa and compareAtPaisa, so the shop can filter and sort on it.
// This brings those up to date with the sale dates. It runs every hour and after every price change.
// The rule is the same as `currentPrice` in src/lib/pricing.ts.

/** Returns how many variants changed. */
export async function refreshSalePrices(now = new Date(), tx: Tx = db(), variantIds?: string[]) {
  return tx.$executeRaw`
    WITH next AS (
      SELECT id,
        CASE WHEN running THEN "salePaisa" ELSE "regularPaisa" END AS price,
        CASE WHEN running THEN "regularPaisa" END AS was
      FROM (
        SELECT id, "salePaisa", "regularPaisa",
          ("salePaisa" IS NOT NULL AND "salePaisa" < "regularPaisa"
            AND ("saleStartsAt" IS NULL OR "saleStartsAt" <= ${now})
            AND ("saleEndsAt" IS NULL OR "saleEndsAt" > ${now})) AS running
        FROM "ProductVariant"
        WHERE ${variantIds ?? null}::text[] IS NULL OR id = ANY(${variantIds ?? null}::text[])
      ) AS v
    )
    UPDATE "ProductVariant" AS pv
    SET "pricePaisa" = next.price, "compareAtPaisa" = next.was, "updatedAt" = now()
    FROM next
    WHERE pv.id = next.id
      AND (pv."pricePaisa" IS DISTINCT FROM next.price OR pv."compareAtPaisa" IS DISTINCT FROM next.was)`;
}
