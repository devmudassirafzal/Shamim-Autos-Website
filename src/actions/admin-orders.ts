'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import type { ActionResult } from '@/lib/action-result';
import { logActivity } from '@/server/admin/activity';
import { withAdmin } from '@/server/admin/session';
import { db } from '@/server/db';
import { emailOrderUpdate, whatsappUpdateLink } from '@/server/order-notify';
import { addOrderNote, refundOrder, updateTracking } from '@/server/admin/orders';
import { eventForStatus } from '@/server/order-notify';
import { changeOrderStatus, rejectPayment, verifyPayment } from '@/server/orders';
import type { OrderStatus } from '@/generated/prisma/enums';
import { fieldProblem, invalid } from '@/lib/action-result';
import { parseRupees } from '@/lib/money';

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

const STATUSES = [
  'PENDING',
  'PAYMENT_VERIFIED',
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'READY_FOR_PICKUP',
  'DELIVERED',
  'CANCELLED',
  'RETURNED',
] as const satisfies readonly OrderStatus[];

const statusSchema = z
  .object({
    to: z.enum(STATUSES),
    note: z.string().trim().max(500).optional(),
    courier: z.string().trim().max(60).optional(),
    trackingNumber: z.string().trim().max(60).optional(),
    restock: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.to !== 'SHIPPED') return;
    if (!value.courier)
      ctx.addIssue({ code: 'custom', path: ['courier'], message: 'Enter the courier name.' });
    if (!value.trackingNumber)
      ctx.addIssue({ code: 'custom', path: ['trackingNumber'], message: 'Enter the tracking number.' });
  });

/** Moves the order on, emails the customer and hands back a ready WhatsApp message. */
export async function changeStatusAction(orderId: string, input: unknown): Promise<Done> {
  return withAdmin('orders', async (admin) => {
    if (!id.safeParse(orderId).success) return { ok: false, message: 'That order was not found.' };
    const parsed = statusSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const before = await db().order.findUnique({
      where: { id: orderId },
      select: { number: true, status: true },
    });
    const result = await changeOrderStatus(orderId, {
      ...parsed.data,
      note: parsed.data.note || undefined,
      actor: { name: admin.name, userId: admin.userId },
    });
    if (!result.ok) return result;
    await logActivity({
      userId: admin.userId,
      action: 'status',
      entity: 'order',
      entityId: orderId,
      before: { status: before?.status },
      after: { status: parsed.data.to },
      details: { name: before?.number },
    });
    const event = eventForStatus(parsed.data.to);
    if (event) after(() => emailOrderUpdate(orderId, event));
    revalidatePath('/admin', 'layout');
    revalidatePath('/track');
    return { ok: true, whatsapp: event ? await whatsappUpdateLink(orderId, event) : null };
  });
}

const noteSchema = z.string().trim().min(1, 'Write the note first.').max(2000);

export async function addNoteAction(orderId: string, body: unknown): Promise<ActionResult> {
  return withAdmin('orders', async (admin) => {
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) return fieldProblem('body', parsed.error.issues[0]!.message);
    const result = await addOrderNote(orderId, parsed.data, { name: admin.name, userId: admin.userId });
    if (result.ok) revalidatePath(`/admin/orders/${orderId}`);
    return result;
  });
}

const trackingSchema = z.object({
  courier: z.string().trim().min(2, 'Enter the courier name.').max(60),
  trackingNumber: z.string().trim().min(3, 'Enter the tracking number.').max(60),
});

export async function updateTrackingAction(orderId: string, input: unknown): Promise<ActionResult> {
  return withAdmin('orders', async (admin) => {
    const parsed = trackingSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const result = await updateTracking(orderId, parsed.data, { name: admin.name, userId: admin.userId });
    if (result.ok) revalidatePath(`/admin/orders/${orderId}`);
    return result;
  });
}

const refundSchema = z.object({
  amount: z.string().trim().min(1, 'Enter the amount you sent back.'),
  note: z.string().trim().max(300).optional(),
});

export async function refundAction(orderId: string, input: unknown): Promise<Done> {
  return withAdmin('orders', async (admin) => {
    const parsed = refundSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const amountPaisa = parseRupees(parsed.data.amount);
    if (amountPaisa === null || amountPaisa <= 0) return fieldProblem('amount', 'Enter an amount in rupees.');
    const result = await refundOrder(
      orderId,
      { amountPaisa, note: parsed.data.note || null },
      { name: admin.name, userId: admin.userId },
    );
    if (!result.ok)
      return result.message.includes('more than') ? fieldProblem('amount', result.message) : result;
    after(() => emailOrderUpdate(orderId, 'refunded'));
    revalidatePath('/admin', 'layout');
    return { ok: true, whatsapp: await whatsappUpdateLink(orderId, 'refunded') };
  });
}
