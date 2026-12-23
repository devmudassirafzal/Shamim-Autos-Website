'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import { removeDemoData } from '@/server/admin/demo';
import { withAdmin } from '@/server/admin/session';

export async function removeDemoAction(confirm: unknown): Promise<ActionResult<{ removed: number }>> {
  return withAdmin('demo', async (admin) => {
    if (typeof confirm !== 'string' || confirm.trim().toUpperCase() !== 'DELETE')
      return {
        ok: false,
        message: 'Type DELETE to confirm.',
        fields: { confirm: 'Type DELETE to confirm.' },
      };
    const counts = await removeDemoData(admin.userId);
    revalidatePath('/', 'layout');
    return {
      ok: true,
      removed: Object.entries(counts).reduce(
        (sum, [key, value]) => (key === 'brandsKept' ? sum : sum + value),
        0,
      ),
    };
  });
}
