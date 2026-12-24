'use server';

import { revalidatePath } from 'next/cache';
import { type ActionResult, invalid } from '@/lib/action-result';
import {
  type AlertsInput,
  alertsSchema,
  type StoreInput,
  storeSchema,
  type TemplatesInput,
  templatesSchema,
} from '@/schemas/admin-settings';
import { withAdmin } from '@/server/admin/session';
import { saveAlertSettings, saveStoreSettings, saveTemplates } from '@/server/admin/settings';

export async function storeSettingsAction(input: StoreInput): Promise<ActionResult> {
  return withAdmin('settings', async (admin) => {
    const parsed = storeSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await saveStoreSettings(parsed.data, admin);
    // The footer, page titles and maintenance mode are on every store page.
    revalidatePath('/', 'layout');
    return { ok: true };
  });
}

export async function alertSettingsAction(input: AlertsInput): Promise<ActionResult> {
  return withAdmin('settings', async (admin) => {
    const parsed = alertsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await saveAlertSettings(parsed.data, admin);
    revalidatePath('/admin', 'layout');
    return { ok: true };
  });
}

export async function templatesAction(input: TemplatesInput): Promise<ActionResult> {
  return withAdmin('settings', async (admin) => {
    const parsed = templatesSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await saveTemplates(parsed.data, admin);
    revalidatePath('/admin', 'layout');
    return { ok: true };
  });
}
