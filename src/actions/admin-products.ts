'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { can } from '@/lib/admin-roles';
import { fieldProblem, invalid, type ActionResult } from '@/lib/action-result';
import { productSchema, type ProductInput } from '@/schemas/admin-product';
import {
  bulkUpdateProducts,
  compatibilityOf,
  duplicateProduct,
  findProducts,
  saveProduct,
  Taken,
  type BulkOperation,
} from '@/server/admin/products';
import { withAdmin } from '@/server/admin/session';

/** Product pages and listings read the database on each visit; this refreshes the few pages built ahead. */
const refreshShop = () => revalidatePath('/', 'layout');

export async function saveProductAction(
  input: ProductInput,
): Promise<ActionResult<{ id: string; slug: string }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = productSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    try {
      const saved = await saveProduct(parsed.data, admin.userId, { keepCost: !can(admin.role, 'money') });
      refreshShop();
      return { ok: true, ...saved };
    } catch (error) {
      if (error instanceof Taken)
        return error.field ? fieldProblem(error.field, error.message) : { ok: false, message: error.message };
      throw error;
    }
  });
}

const id = z.string().min(1).max(40);

export async function duplicateProductAction(productId: string): Promise<ActionResult<{ id: string }>> {
  return withAdmin('catalogue', async (admin) => {
    if (!id.safeParse(productId).success) return { ok: false, message: 'That product was not found.' };
    const copy = await duplicateProduct(productId, admin.userId);
    if (!copy) return { ok: false, message: 'That product was not found.' };
    revalidatePath('/admin/products');
    return { ok: true, id: copy };
  });
}

const bulkSchema = z.object({
  ids: z.array(id).min(1, 'Select at least one product.').max(500),
  change: z.discriminatedUnion('op', [
    z.object({ op: z.enum(['publish', 'unpublish', 'delete', 'restore', 'feature', 'unfeature']) }),
    z.object({ op: z.literal('category'), categoryId: id }),
    z
      .object({
        op: z.literal('price'),
        kind: z.enum(['percent', 'fixed']),
        direction: z.enum(['up', 'down']),
        amount: z.number().int().positive(),
      })
      .refine(
        (change) => change.kind === 'fixed' || change.amount <= (change.direction === 'down' ? 90 : 500),
        {
          message: 'Use a percentage between 1 and 90 for a cut, or up to 500 for a rise.',
        },
      ),
  ]),
});

export async function bulkProductsAction(
  ids: string[],
  change: BulkOperation,
): Promise<ActionResult<{ count: number }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = bulkSchema.safeParse({ ids, change });
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]!.message };
    const count = await bulkUpdateProducts(parsed.data.ids, parsed.data.change, admin.userId);
    refreshShop();
    return { ok: true, count };
  });
}

export async function findProductsAction(q: string, exceptId?: string) {
  return withAdmin('catalogue', async () => ({
    ok: true as const,
    products: await findProducts(String(q).slice(0, 80), exceptId),
  }));
}

export async function compatibilityOfAction(productId: string) {
  return withAdmin('catalogue', async () => {
    if (!id.safeParse(productId).success)
      return { ok: false as const, message: 'That product was not found.' };
    const found = await compatibilityOf(productId);
    return found
      ? { ok: true as const, ...found }
      : { ok: false as const, message: 'That product was not found.' };
  });
}
