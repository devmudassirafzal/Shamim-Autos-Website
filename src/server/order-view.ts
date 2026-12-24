import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { OrderStatus } from '@/lib/order-status';
import { parseOrderNumber } from '@/lib/order-status';
import { db } from './db';
import { getSetting } from './settings';
import { type OrderAddress, proofProblem } from './orders';
import { checkKey, signKey } from './signed-keys';

const orderSelect = {
  id: true,
  number: true,
  customerId: true,
  customer: { select: { userId: true } },
  contactName: true,
  contactPhone: true,
  contactEmail: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  deliveryMethod: true,
  address: true,
  courier: true,
  trackingNumber: true,
  minDays: true,
  maxDays: true,
  subtotalPaisa: true,
  discountPaisa: true,
  shippingPaisa: true,
  codFeePaisa: true,
  totalPaisa: true,
  couponCode: true,
  customerNote: true,
  createdAt: true,
  items: {
    select: {
      id: true,
      variantId: true,
      name: true,
      variantName: true,
      sku: true,
      imageUrl: true,
      unitPricePaisa: true,
      quantity: true,
      variant: { select: { product: { select: { slug: true, status: true, deletedAt: true } } } },
    },
  },
  history: { orderBy: { createdAt: 'asc' }, select: { to: true, createdAt: true } },
  payments: {
    orderBy: { createdAt: 'desc' },
    take: 1,
    select: { rejectReason: true, reference: true, submittedAt: true },
  },
} satisfies Prisma.OrderSelect;

type Row = Prisma.OrderGetPayload<{ select: typeof orderSelect }>;
export type OrderView = Omit<Row, 'address' | 'customer'> & {
  address: OrderAddress | null;
  /** False for guest orders, which can still be added to an account. */
  ownedByAccount: boolean;
};

const toView = ({ customer, ...row }: Row): OrderView => ({
  ...row,
  address: row.address as OrderAddress | null,
  ownedByAccount: Boolean(customer?.userId),
});

/** Any order, for staff pages that have already checked the role. */
export async function getOrderForStaff(id: string): Promise<OrderView | null> {
  const row = await db().order.findFirst({ where: { id, deletedAt: null }, select: orderSelect });
  return row && toView(row);
}

/** The order behind a private link. Null when the key is wrong, the same as when the order does not exist. */
export async function getOrderByKey(number: string, key: unknown): Promise<OrderView | null> {
  const row = await db().order.findFirst({ where: { number, deletedAt: null }, select: orderSelect });
  return row && checkKey('order', row.id, key) ? toView(row) : null;
}

export async function getCustomerOrder(number: string, customerId: string): Promise<OrderView | null> {
  const row = await db().order.findFirst({
    where: { number, customerId, deletedAt: null },
    select: orderSelect,
  });
  return row && toView(row);
}

export async function listCustomerOrders(customerId: string, take?: number) {
  return db().order.findMany({
    where: { customerId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take,
    select: {
      number: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      totalPaisa: true,
      createdAt: true,
      items: { select: { id: true, name: true, quantity: true, imageUrl: true } },
    },
  });
}
export type OrderListItem = Awaited<ReturnType<typeof listCustomerOrders>>[number];

export type AccountInfo = {
  method: string;
  title: string;
  number: string;
  bankName: string | null;
  /** The shop's steps for this way of paying, the same on every account of the method. */
  instructions: string | null;
};

/** Every active account, with the shop's instructions for its method. */
export async function paymentAccounts(method?: Row['paymentMethod']): Promise<AccountInfo[]> {
  const [accounts, settings] = await Promise.all([
    db().paymentAccount.findMany({
      where: { isActive: true, ...(method ? { method } : {}) },
      orderBy: { sortOrder: 'asc' },
      select: { method: true, title: true, number: true, bankName: true },
    }),
    getSetting('payments'),
  ]);
  return accounts.map((account) => ({
    ...account,
    instructions: settings[account.method].instructions || null,
  }));
}

export const paymentAccountsFor = (method: Row['paymentMethod']) => paymentAccounts(method);

export type Tracked = {
  number: string;
  status: OrderStatus;
  paymentMethod: Row['paymentMethod'];
  paymentStatus: Row['paymentStatus'];
  deliveryMethod: Row['deliveryMethod'];
  courier: string | null;
  trackingNumber: string | null;
  minDays: number | null;
  maxDays: number | null;
  history: { to: OrderStatus; createdAt: Date }[];
  /** Present while a transfer still needs its screenshot. The key allows sending one and nothing else. */
  payment: { key: string; totalPaisa: number; accounts: AccountInfo[]; rejectReason: string | null } | null;
};

/** Status only: no address, name or prices of a finished order, as a number and a mobile are easy to know. */
export async function trackOrder(typedNumber: string, phone: string): Promise<Tracked | null> {
  const number = parseOrderNumber(typedNumber);
  if (!number) return null;
  const row = await db().order.findFirst({
    where: { number, contactPhone: phone, deletedAt: null },
    select: orderSelect,
  });
  if (!row) return null;
  return {
    number: row.number,
    status: row.status,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    deliveryMethod: row.deliveryMethod,
    courier: row.courier,
    trackingNumber: row.trackingNumber,
    minDays: row.minDays,
    maxDays: row.maxDays,
    history: row.history,
    payment: proofProblem(row)
      ? null
      : {
          key: signKey('proof', row.id),
          totalPaisa: row.totalPaisa,
          accounts: await paymentAccountsFor(row.paymentMethod),
          rejectReason: row.payments[0]?.rejectReason ?? null,
        },
  };
}

type Amounts = Pick<
  OrderView,
  'subtotalPaisa' | 'discountPaisa' | 'couponCode' | 'deliveryMethod' | 'shippingPaisa' | 'codFeePaisa'
>;

/** The lines above the total, the same on the order page and the invoice. */
export const orderAmounts = (order: Amounts): [label: string, paisa: number][] => [
  ['Subtotal', order.subtotalPaisa],
  ...(order.discountPaisa
    ? [[`Discount (${order.couponCode})`, -order.discountPaisa] as [string, number]]
    : []),
  [order.deliveryMethod === 'PICKUP' ? 'Store pickup' : 'Delivery', order.shippingPaisa],
  ...(order.codFeePaisa ? [['Cash on Delivery fee', order.codFeePaisa] as [string, number]] : []),
];
