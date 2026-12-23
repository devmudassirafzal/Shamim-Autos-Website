'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { IMPORT_CHUNK, IMPORT_FIELDS } from '@/lib/product-import';
import { existingSkus, type GroupOutcome, importRows } from '@/server/admin/product-import';
import { withAdmin } from '@/server/admin/session';

const rowSchema = z.object({
  line: z.int().min(1),
  values: z.object(
    Object.fromEntries(IMPORT_FIELDS.map((field) => [field.key, z.string().max(20_000)])) as Record<
      (typeof IMPORT_FIELDS)[number]['key'],
      z.ZodString
    >,
  ),
});

export async function importChunkAction(rows: unknown): Promise<ActionResult<{ outcomes: GroupOutcome[] }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = z.array(rowSchema).min(1).max(IMPORT_CHUNK).safeParse(rows);
    if (!parsed.success)
      return { ok: false, message: 'These rows could not be read. Reload the page and try again.' };
    const outcomes = await importRows(parsed.data, admin.userId);
    revalidatePath('/', 'layout');
    return { ok: true, outcomes };
  });
}

export async function existingSkusAction(skus: unknown): Promise<ActionResult<{ skus: string[] }>> {
  return withAdmin('catalogue', async () => {
    const parsed = z.array(z.string().max(60)).max(5000).safeParse(skus);
    if (!parsed.success) return { ok: false, message: 'Too many rows. Split the file into parts of 5,000.' };
    return { ok: true, skus: await existingSkus(parsed.data) };
  });
}
