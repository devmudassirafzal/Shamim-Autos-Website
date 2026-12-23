'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { invalid, type ActionResult } from '@/lib/action-result';
import { replyToReview, setReviewStatus } from '@/server/admin/reviews';
import { withAdmin } from '@/server/admin/session';

const ids = z.array(z.string().min(1).max(40)).min(1).max(100);

export async function reviewStatusAction(
  reviewIds: unknown,
  status: unknown,
): Promise<ActionResult<{ changed: number }>> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = z
      .object({ ids, status: z.enum(['APPROVED', 'HIDDEN', 'REJECTED', 'PENDING']) })
      .safeParse({ ids: reviewIds, status });
    if (!parsed.success) return { ok: false, message: 'Choose at least one review.' };
    const changed = await setReviewStatus(parsed.data.ids, parsed.data.status, admin.userId);
    revalidatePath('/', 'layout');
    return { ok: true, changed };
  });
}

const replySchema = z.object({
  id: z.string().min(1).max(40),
  reply: z
    .string()
    .trim()
    .max(1000, 'Keep the reply under 1,000 characters.')
    .transform((value) => value || null),
});

export async function replyReviewAction(input: unknown): Promise<ActionResult> {
  return withAdmin('catalogue', async (admin) => {
    const parsed = replySchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!(await replyToReview(parsed.data.id, parsed.data.reply, admin.userId)))
      return { ok: false, message: 'This review no longer exists.' };
    revalidatePath('/', 'layout');
    return { ok: true };
  });
}
