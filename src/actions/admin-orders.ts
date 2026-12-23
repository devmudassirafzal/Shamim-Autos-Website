'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { logActivity } from '@/server/admin/activity';
import { withAdmin } from '@/server/admin/session';
import { db } from '@/server/db';
import { emailOrderUpdate, whatsappUpdateLink } from '@/server/order-notify';
import { rejectPayment, verifyPayment } from '@/server/orders';

const id = z.string().min(1).max(40);
const reason = z.string().trim().min(3, 'Say why, so the customer knows what to send.').max(300);

type Done = ActionResult<{ whatsapp: string | null }>;

export async function verifyPaymentAction(orderId: string): Promise<Done> {
  return withAdmin('orders', async (admin) => {
    if (!id.safeParse(orderId).success) return { ok: false, message: 'That order was not found.' };
    const result = await verifyPayment(orderId, { name: admin.name, userId: admin.userId });
    if (!result.ok) return result;
    const order = await db().order.findUniqueOrThrow({ where: { id: orderId }, select: { number: true } });
    await logActivity({
      userId: admin.userId,
      action: 'approve',
      entity: 'payment',
      entityId: orderId,
      details: { name: order.number },
    });
    after(() => emailOrderUpdate(orderId, 'paymentVerified'));
    revalidatePath('/admin', 'layout');
    return { ok: true, whatsapp: await whatsappUpdateLink(orderId, 'paymentVerified') };
  });
}

export async function rejectPaymentAction(orderId: string, why: string): Promise<Done> {
  return withAdmin('orders', async (admin) => {
    const parsed = reason.safeParse(why);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]!.message };
    if (!id.safeParse(orderId).success) return { ok: false, message: 'That order was not found.' };
    const result = await rejectPayment(orderId, { name: admin.name, userId: admin.userId }, parsed.data);
    if (!result.ok) return result;
    const order = await db().order.findUniqueOrThrow({ where: { id: orderId }, select: { number: true } });
    await logActivity({
      userId: admin.userId,
      action: 'reject',
      entity: 'payment',
      entityId: orderId,
      details: { name: order.number, reason: parsed.data },
    });
    after(() => emailOrderUpdate(orderId, 'paymentRejected'));
    revalidatePath('/admin', 'layout');
    return { ok: true, whatsapp: await whatsappUpdateLink(orderId, 'paymentRejected') };
  });
}
