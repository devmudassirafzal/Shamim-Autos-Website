'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { fieldProblem, invalid, type ActionResult } from '@/lib/action-result';
import { changeStock, setThreshold, StockChanged, STOCK_REASONS } from '@/server/admin/inventory';
import { withAdmin } from '@/server/admin/session';

const stockSchema = z.object({
  variantId: z.string().min(1).max(40),
  seen: z.int().min(-100_000).max(1_000_000),
  next: z.coerce
    .number({ message: 'Enter the number in stock.' })
    .int('Whole numbers only.')
    .min(0, 'Stock cannot be below 0.')
    .max(1_000_000, 'That number is too big.'),
  reason: z.enum(
    Object.keys(STOCK_REASONS) as [keyof typeof STOCK_REASONS, ...(keyof typeof STOCK_REASONS)[]],
    { message: 'Choose why it changed.' },
  ),
  note: z
    .string()
    .trim()
    .max(200, 'Keep the note under 200 characters.')
    .optional()
    .transform((value) => value || null),
});

export async function changeStockAction(input: unknown): Promise<ActionResult<{ stock: number }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = stockSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    try {
      await changeStock(parsed.data, admin.userId);
    } catch (error) {
      if (error instanceof StockChanged)
        return fieldProblem(
          'next',
          'The stock changed while you were editing, probably from an order. Reload and count again.',
        );
      throw error;
    }
    revalidatePath('/', 'layout');
    return { ok: true, stock: parsed.data.next };
  });
}

export async function setThresholdAction(variantId: string, value: unknown): Promise<ActionResult> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = z.coerce.number().int().min(0).max(10_000).safeParse(value);
    if (!parsed.success || !variantId) return { ok: false, message: 'Enter a whole number from 0.' };
    await setThreshold(variantId, parsed.data, admin.userId);
    return { ok: true };
  });
}
