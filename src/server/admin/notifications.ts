import 'server-only';
import { db } from '../db';
import type { Tx } from '../orders';

// Alerts for the bell in the admin's top bar. They are shared by all staff: one person marking them read
// clears them for everyone, which suits a small team working from the same list.

export type StaffNotice = { type: string; title: string; body?: string; href?: string };

/** Never throws: a missing alert must not stop an order or a booking. */
export async function notifyStaff(notice: StaffNotice, tx: Tx = db()) {
  try {
    await tx.notification.create({ data: { ...notice, userId: null } });
  } catch (error) {
    console.error('Could not save a staff notification', error);
  }
}

export async function latestNotifications() {
  const [items, unread] = await Promise.all([
    db().notification.findMany({
      where: { userId: null },
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: { id: true, title: true, body: true, href: true, readAt: true, createdAt: true },
    }),
    db().notification.count({ where: { userId: null, readAt: null } }),
  ]);
  return { items, unread };
}
