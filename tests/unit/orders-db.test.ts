// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { rupees } from '@/lib/money';
import { checkoutSchema } from '@/schemas/checkout';
import { db } from '@/server/db';
import {
  changeOrderStatus,
  placeOrder,
  recordPaymentProof,
  rejectPayment,
  verifyPayment,
} from '@/server/orders';
import { buildQuote } from '@/server/quote';

// Runs against the database in DATABASE_URL, on products it creates and removes itself.
const staff = { name: 'Test' };
const mark = `test-${randomUUID().slice(0, 8)}`;
let phoneCount = 0;

describe.skipIf(!process.env.DATABASE_URL)('orders in the database', () => {
  let variantId: string;

  const setup = async (stock: number) => {
    const category = await db().category.findFirstOrThrow({ where: { path: 'spare-parts' } });
    const id = randomUUID().slice(0, 8);
    const product = await db().product.create({
      data: {
        name: `${mark} part`,
        slug: `${mark}-${id}`,
        status: 'ACTIVE',
        categoryId: category.id,
        variants: {
          create: {
            sku: `${mark}-${id}`,
            regularPaisa: rupees(1000),
            pricePaisa: rupees(1000),
            stock,
            stockMovements: { create: { change: stock, reason: 'OPENING' } },
          },
        },
      },
      include: { variants: true },
    });
    variantId = product.variants[0]!.id;
  };
  beforeEach(() => setup(3));

  const order = async (
    quantity: number,
    { payment = 'COD', key = randomUUID(), coupon }: { payment?: string; key?: string; coupon?: string } = {},
  ) => {
    const details = checkoutSchema.parse({
      name: `${mark} buyer`,
      phone: `0300${String(1000000 + phoneCount++)}`,
      email: '',
      delivery: 'PICKUP',
      city: '',
      town: '',
      address: '',
      landmark: '',
      notes: '',
      payment,
      terms: true,
    });
    const cart = { lines: [{ variantId, quantity }], coupon };
    const { quote } = await buildQuote({ ...cart, delivery: 'PICKUP', payment: details.payment });
    return placeOrder({ details, cart, expectedTotal: quote.total, idempotencyKey: key, customerId: null });
  };
  const placed = async (...args: Parameters<typeof order>) => {
    const result = await order(...args);
    if (!result.ok) throw new Error(result.message);
    return result.order;
  };
  const stock = async () => (await db().productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;
  const movements = async () =>
    (await db().stockMovement.aggregate({ where: { variantId }, _sum: { change: true } }))._sum.change;

  it('reserves stock, numbers the order and logs the movement', async () => {
    const { number, id } = await placed(2);
    expect(number).toMatch(/^SA-\d{4}-\d{6}$/);
    expect(await stock()).toBe(1);
    expect(await movements()).toBe(1);
    expect(await db().orderStatusHistory.findMany({ where: { orderId: id } })).toMatchObject([
      { to: 'PENDING', actor: 'Customer' },
    ]);
  });

  it('sells the last items only once when people buy at the same moment', async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => order(1)));
    expect(results.filter((result) => result.ok)).toHaveLength(3);
    expect(await stock()).toBe(0);
    const numbers = results.flatMap((result) => (result.ok ? result.order.number : []));
    expect(new Set(numbers).size).toBe(3);
  });

  it('creates one order for a double tap', async () => {
    const key = randomUUID();
    const results = await Promise.all([order(1, { key }), order(1, { key })]);
    const ids = results.map((result) => (result.ok ? result.order.id : null));
    expect(ids[0]).toBeTruthy();
    expect(ids[0]).toBe(ids[1]);
    expect(await stock()).toBe(2);
  });

  it('refuses more than there is, and changes nothing', async () => {
    expect((await order(4)).ok).toBe(false);
    expect(await stock()).toBe(3);
  });

  it('gives stock and the coupon back when cancelled, once', async () => {
    const code = `${mark}-C`.toUpperCase();
    await db().coupon.create({ data: { code, type: 'PERCENT', value: 10, usageLimit: 1 } });
    const { id } = await placed(2, { coupon: code });
    expect(await db().order.findUnique({ where: { id } })).toMatchObject({
      discountPaisa: rupees(200),
      totalPaisa: rupees(1800),
    });
    expect((await order(1, { coupon: code })).ok).toBe(false);

    const cancel = () => changeOrderStatus(id, { to: 'CANCELLED', actor: staff });
    const results = await Promise.all([cancel(), cancel()]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(await stock()).toBe(3);
    expect(await movements()).toBe(3);
    expect((await db().coupon.findUniqueOrThrow({ where: { code } })).usedCount).toBe(0);
  });

  it('follows a transfer from rejected screenshot to delivery', async () => {
    const { id } = await placed(1, { payment: 'JAZZCASH' });
    expect((await changeOrderStatus(id, { to: 'CONFIRMED', actor: staff })).ok).toBe(false);
    expect((await recordPaymentProof(id, { fileId: 'a', reference: 'T1' })).ok).toBe(true);
    expect((await recordPaymentProof(id, { fileId: 'b', reference: 'T1' })).ok).toBe(false);
    expect((await rejectPayment(id, staff, 'Not found')).ok).toBe(true);
    expect((await recordPaymentProof(id, { fileId: 'c', reference: 'T2' })).ok).toBe(true);
    expect((await verifyPayment(id, staff)).ok).toBe(true);
    for (const to of ['CONFIRMED', 'PACKED', 'READY_FOR_PICKUP', 'DELIVERED'] as const)
      expect(await changeOrderStatus(id, { to, actor: staff }), to).toEqual({ ok: true });
    const saved = await db().order.findUniqueOrThrow({
      where: { id },
      include: { payments: { orderBy: { createdAt: 'asc' } }, history: true },
    });
    expect(saved).toMatchObject({ status: 'DELIVERED', paymentStatus: 'PAID' });
    expect(saved.payments.map((payment) => payment.status)).toEqual(['REJECTED', 'PAID']);
    expect(saved.history).toHaveLength(6);
  });

  afterAll(async () => {
    const orders = { order: { contactName: `${mark} buyer` } };
    await db().stockMovement.deleteMany({ where: { variant: { product: { name: `${mark} part` } } } });
    await db().payment.deleteMany({ where: orders });
    await db().order.deleteMany({ where: { contactName: `${mark} buyer` } });
    await db().customer.deleteMany({ where: { name: `${mark} buyer` } });
    await db().product.deleteMany({ where: { name: `${mark} part` } });
    await db().coupon.deleteMany({ where: { code: { startsWith: mark.toUpperCase() } } });
    await db().notification.deleteMany({ where: { body: { contains: mark } } });
    await db().$disconnect();
  });
});
