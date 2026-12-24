import 'server-only';
import { OrderEmail, orderEmailSubject } from '@/emails/OrderEmail';
import { site } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { customerWhatsappLink, fillTemplate, type OrderEvent } from '@/lib/order-messages';
import { type OrderStatus, PAYMENT_LABEL } from '@/lib/order-status';
import { db } from './db';
import { sendEmail } from './email';
import { getSetting } from './settings';
import { signKey } from './signed-keys';

/** The customer's private link to their order. */
export const orderLink = (order: { id: string; number: string }) =>
  `${site.url}/order/${order.number}?key=${signKey('order', order.id)}`;

/** The message a new status calls for. Steps such as "packed" are only shown on the timeline. */
export const eventForStatus = (status: OrderStatus): OrderEvent | null =>
  (
    ({
      PAYMENT_VERIFIED: 'paymentVerified',
      CONFIRMED: 'confirmed',
      PACKED: 'packed',
      SHIPPED: 'shipped',
      READY_FOR_PICKUP: 'readyForPickup',
      DELIVERED: 'delivered',
      CANCELLED: 'cancelled',
      RETURNED: 'returned',
    }) as const
  )[status as string] ?? null;

const load = (orderId: string) =>
  db().order.findFirst({
    where: { id: orderId, deletedAt: null },
    include: { items: true, payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });

/** Emails the customer, if they gave an address. Safe to call from anywhere: it never throws. */
export async function emailOrderUpdate(orderId: string, event: OrderEvent): Promise<boolean> {
  try {
    const order = await load(orderId);
    if (!order?.contactEmail) return false;
    const rejectReason = event === 'paymentRejected' ? order.payments[0]?.rejectReason : null;
    return await sendEmail({
      to: order.contactEmail,
      subject: orderEmailSubject(event, order.number),
      body: OrderEmail({ event, order, link: orderLink(order), rejectReason }),
    });
  } catch (error) {
    console.error(`Order email "${event}" failed`, error);
    return false;
  }
}

/** Link that opens WhatsApp on the shop's phone with the same update, ready to send to the customer. */
export async function whatsappUpdateLink(orderId: string, event: OrderEvent): Promise<string | null> {
  const [order, templates] = await Promise.all([load(orderId), getSetting('whatsapp-templates')]);
  if (!order) return null;
  const message = fillTemplate(templates[event], {
    name: order.contactName,
    number: order.number,
    total: formatPaisa(order.totalPaisa),
    payment: PAYMENT_LABEL[order.paymentMethod],
    courier: order.courier ?? 'our courier',
    tracking: order.trackingNumber ?? '',
    refund: formatPaisa(order.refundedPaisa),
    link: orderLink(order),
  });
  return customerWhatsappLink(order.contactPhone, message);
}
