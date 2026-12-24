'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { OTHER_CITY, provinceOf } from '@/config/cities';
import { type ActionResult, invalid, SERVER_PROBLEM, TOO_MANY } from '@/lib/action-result';
import type { Quote } from '@/lib/quote';
import { quoteRequestSchema } from '@/lib/quote';
import { formatPaisa } from '@/lib/money';
import { PAYMENT_LABEL } from '@/lib/order-status';
import { checkoutSchema, trackSchema } from '@/schemas/checkout';
import { db } from '@/server/db';
import { emailOrderUpdate } from '@/server/order-notify';
import { type Tracked, trackOrder } from '@/server/order-view';
import { placeOrder } from '@/server/orders';
import { paymentProvider } from '@/server/payments';
import { allowRequest } from '@/server/rate-limit';
import { getAccount } from '@/server/session';
import { signKey } from '@/server/signed-keys';
import { alertLowStock, alertStaff } from '@/server/staff-alerts';
import { getStoreInfo, MAINTENANCE_REFUSAL } from '@/server/store-info';

const placeSchema = z.object({
  details: checkoutSchema,
  lines: quoteRequestSchema.shape.lines.min(1, 'Your cart is empty.'),
  coupon: quoteRequestSchema.shape.coupon,
  expectedTotal: z.int().min(0),
  idempotencyKey: z.uuid(),
  saveAddress: z.boolean(),
});
export type PlaceOrderRequest = z.input<typeof placeSchema>;

type Placed = { number: string; key: string; redirectTo: string | null };
export type PlaceOrderAnswer = ActionResult<Placed> & { quote?: Quote };

export async function placeOrderAction(input: PlaceOrderRequest): Promise<PlaceOrderAnswer> {
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) {
    const problem = invalid(parsed.error);
    const fields = Object.entries(problem.fields).map(([path, message]) => [
      path.replace(/^details\./, ''),
      message,
    ]);
    return { ...problem, fields: Object.fromEntries(fields) };
  }
  const { details, lines, coupon, saveAddress, ...rest } = parsed.data;

  try {
    if ((await getStoreInfo()).maintenance) return MAINTENANCE_REFUSAL;
    if (!(await allowRequest('checkout')) || !(await allowRequest('checkout', details.phone)))
      return {
        ok: false,
        message: 'Too many orders in a short time. Please wait, or message us on WhatsApp.',
      };

    // Fails here, before anything is saved, when the site has no signing secret.
    signKey('order', 'check');
    const account = await getAccount();
    const customerId = account?.customerId ?? null;
    const result = await placeOrder({ ...rest, details, cart: { lines, coupon }, customerId });
    if (!result.ok) return result;

    const { order, isNew } = result;
    if (isNew) {
      after(() => emailOrderUpdate(order.id, 'placed'));
      after(async () => {
        await alertStaff(
          'order',
          {
            type: 'order',
            title: `New order ${order.number}`,
            body: `${details.name}, ${details.delivery === 'PICKUP' ? 'store pickup' : details.city}`,
            href: `/admin/orders/${order.id}`,
          },
          [
            ['Order', order.number],
            ['Customer', `${details.name}, ${details.phone}`],
            ['Total', formatPaisa(order.totalPaisa)],
            ['Payment', PAYMENT_LABEL[details.payment]],
          ],
        );
        await alertLowStock(lines);
      });
      if (customerId) await db().cartItem.deleteMany({ where: { cart: { customerId } } });
      if (customerId && saveAddress && details.delivery === 'COURIER')
        await db()
          .address.create({
            data: {
              customerId,
              recipient: details.name,
              phone: details.phone,
              line1: details.address,
              landmark: details.landmark || null,
              city: details.city === OTHER_CITY ? details.town : details.city,
              province: provinceOf(details.city) ?? '',
              isDefault: (await db().address.count({ where: { customerId } })) === 0,
            },
          })
          .catch((error: unknown) => console.error('Saving the address failed', error));
    }
    const start = await paymentProvider(details.payment).start({ ...order, totalPaisa: rest.expectedTotal });
    return {
      ok: true,
      number: order.number,
      key: signKey('order', order.id),
      redirectTo: start.next === 'redirect' ? start.url : null,
    };
  } catch (error) {
    console.error('Placing an order failed', error);
    return {
      ok: false,
      message: 'We could not place your order just now. Please try again. You will not be charged twice.',
    };
  }
}

export async function trackOrderAction(input: unknown): Promise<ActionResult<{ order: Tracked }>> {
  const parsed = trackSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    // The second limit stops someone from trying many mobile numbers on one order.
    if (!(await allowRequest('track')) || !(await allowRequest('track', parsed.data.number.toUpperCase())))
      return TOO_MANY;
    const order = await trackOrder(parsed.data.number, parsed.data.phone);
    return order
      ? { ok: true, order }
      : {
          ok: false,
          message:
            'We found no order with this number and mobile. Use the mobile number you gave when ordering.',
        };
  } catch (error) {
    console.error('Order tracking failed', error);
    return SERVER_PROBLEM;
  }
}
