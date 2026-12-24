import 'server-only';
import { site } from '@/config/site';
import { NoticeEmail } from '@/emails/BookingEmail';
import { notifyStaff, type StaffNotice } from './admin/notifications';
import { staffEmails } from './bookings';
import { db } from './db';
import { sendEmail } from './email';
import { getSetting } from './settings';

export type AlertKind = 'order' | 'payment' | 'booking' | 'quote' | 'lowStock';

/** Whether this kind of alert is emailed, as set in Settings. */
export async function emailsAlert(kind: AlertKind) {
  return (await getSetting('alerts'))[kind];
}

/**
 * Puts an alert on the admin bell and, when Settings say so, emails it to the shop. Call it after the change
 * is saved, never inside a transaction. Never throws.
 */
export async function alertStaff(kind: AlertKind, notice: StaffNotice, lines: [string, string][] = []) {
  await notifyStaff({ ...notice, type: kind });
  try {
    if (!(await emailsAlert(kind))) return;
    const to = await staffEmails();
    await Promise.all(
      to.map((address) =>
        sendEmail({
          to: address,
          subject: notice.title,
          body: NoticeEmail({
            title: notice.title,
            lines,
            text: notice.body,
            link: notice.href ? new URL(notice.href, site.url).toString() : undefined,
            linkLabel: 'Open in the admin',
          }),
        }),
      ),
    );
  } catch (error) {
    console.error(`Staff alert "${kind}" email failed`, error);
  }
}

/**
 * After a sale: alerts once for each variant that has just reached its low-stock level. `sold` is how many
 * of each variant the sale took, so a variant already below the level before the sale is not alerted again.
 */
export async function alertLowStock(sold: { variantId: string; quantity: number }[]) {
  if (!sold.length) return;
  const variants = await db().productVariant.findMany({
    where: { id: { in: sold.map((line) => line.variantId) } },
    select: {
      id: true,
      sku: true,
      name: true,
      stock: true,
      lowStockAt: true,
      product: { select: { name: true } },
    },
  });
  const taken = new Map(sold.map((line) => [line.variantId, line.quantity]));
  const crossed = variants.filter(
    (variant) =>
      variant.stock <= variant.lowStockAt &&
      variant.stock + (taken.get(variant.id) ?? 0) > variant.lowStockAt,
  );
  const [first] = crossed;
  if (!first) return;
  const label = (variant: (typeof crossed)[number]) =>
    variant.name && variant.name !== 'Standard'
      ? `${variant.product.name}, ${variant.name}`
      : variant.product.name;
  await alertStaff(
    'lowStock',
    {
      type: 'lowStock',
      title: crossed.length === 1 ? `Low stock: ${label(first)}` : `${crossed.length} items are low on stock`,
      body: crossed.length === 1 ? `${first.stock} left` : undefined,
      href: '/admin/inventory?show=low',
    },
    crossed.map((variant) => [`${label(variant)} (${variant.sku})`, `${variant.stock} left`]),
  );
}
