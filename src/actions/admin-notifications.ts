'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import { withAdmin } from '@/server/admin/session';
import { db } from '@/server/db';

export async function markNotificationsReadAction(): Promise<ActionResult> {
  return withAdmin('dashboard', async () => {
    await db().notification.updateMany({
      where: { userId: null, readAt: null },
      data: { readAt: new Date() },
    });
    revalidatePath('/admin', 'layout');
    return { ok: true };
  });
}
