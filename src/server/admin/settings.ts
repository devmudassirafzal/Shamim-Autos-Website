import 'server-only';
import type { z } from 'zod';
import type { alertsSchema, storeSchema, templatesSchema } from '@/schemas/admin-settings';
import { db } from '../db';
import { getSetting, saveSetting, type SettingKey } from '../settings';
import { logActivity } from './activity';
import type { StaffActor } from './orders';

async function save<K extends SettingKey>(
  key: K,
  value: Parameters<typeof saveSetting<K>>[1],
  actor: StaffActor,
) {
  const before = await getSetting(key);
  await db().$transaction(async (tx) => {
    const after = await saveSetting(key, value, tx);
    await logActivity(
      {
        userId: actor.userId,
        action: 'update',
        entity: 'settings',
        entityId: key,
        before: before as Record<string, unknown>,
        after: after as Record<string, unknown>,
      },
      tx,
    );
  });
}

export const saveStoreSettings = (data: z.output<typeof storeSchema>, actor: StaffActor) =>
  save('store', data, actor);

export async function saveAlertSettings(
  { staffEmail, ...alerts }: z.output<typeof alertsSchema>,
  actor: StaffActor,
) {
  await save('alerts', alerts, actor);
  const bookings = await getSetting('bookings');
  await save('bookings', { ...bookings, staffEmail: staffEmail || null }, actor);
}

export const saveTemplates = (data: z.output<typeof templatesSchema>, actor: StaffActor) =>
  save('whatsapp-templates', data, actor);
