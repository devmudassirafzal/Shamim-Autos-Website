import type { DeliveryMethod, OrderStatus, PaymentMethod, PaymentStatus } from '@/generated/prisma/enums';

export type { DeliveryMethod, OrderStatus, PaymentMethod, PaymentStatus };

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  COD: 'Cash on Delivery',
  JAZZCASH: 'JazzCash',
  EASYPAISA: 'EasyPaisa',
  BANK_TRANSFER: 'Bank transfer',
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Order placed',
  PAYMENT_VERIFIED: 'Payment verified',
  CONFIRMED: 'Confirmed',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  READY_FOR_PICKUP: 'Ready for pickup',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
};

type OrderShape = {
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  deliveryMethod: DeliveryMethod;
};

export const isManualPayment = (method: PaymentMethod) => method !== 'COD';

/** The normal path of an order, in order. Shown on the timeline. */
export const statusPath = ({
  paymentMethod,
  deliveryMethod,
}: Omit<OrderShape, 'paymentStatus'>): OrderStatus[] => [
  'PENDING',
  ...(isManualPayment(paymentMethod) ? (['PAYMENT_VERIFIED'] as const) : []),
  'CONFIRMED',
  'PACKED',
  deliveryMethod === 'PICKUP' ? 'READY_FOR_PICKUP' : 'SHIPPED',
  'DELIVERED',
];

/** Where staff may move an order next. PAYMENT_VERIFIED is only reached by verifying the payment. */
export function nextStatuses(status: OrderStatus, order: OrderShape): OrderStatus[] {
  switch (status) {
    case 'PENDING':
      return !isManualPayment(order.paymentMethod) || order.paymentStatus === 'PAID'
        ? ['CONFIRMED', 'CANCELLED']
        : ['CANCELLED'];
    case 'PAYMENT_VERIFIED':
      return ['CONFIRMED', 'CANCELLED'];
    case 'CONFIRMED':
      return ['PACKED', 'CANCELLED'];
    case 'PACKED':
      return [order.deliveryMethod === 'PICKUP' ? 'READY_FOR_PICKUP' : 'SHIPPED', 'CANCELLED'];
    case 'SHIPPED':
      return ['DELIVERED', 'RETURNED'];
    case 'READY_FOR_PICKUP':
      return ['DELIVERED', 'CANCELLED'];
    case 'DELIVERED':
      return ['RETURNED'];
    case 'CANCELLED':
    case 'RETURNED':
      return [];
  }
}

/** SA-2026-000123 */
export const orderNumber = (year: number, sequence: number) =>
  `SA-${year}-${String(sequence).padStart(6, '0')}`;

/** Accepts "sa 2026 123" as well. Null when it cannot be an order number. */
export function parseOrderNumber(input: string): string | null {
  const match =
    /^SA[\s-]*(\d{4})[\s-]+(\d{1,9})$/i.exec(input.trim()) ?? /^SA-?(\d{4})(\d{6,9})$/i.exec(input.trim());
  return match ? orderNumber(Number(match[1]), Number(match[2])) : null;
}

const inPakistan = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', ...options });
const date = inPakistan({ day: 'numeric', month: 'short', year: 'numeric' });
const dateTime = inPakistan({
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});
export const formatDate = (value: Date) => date.format(value);
export const formatDateTime = (value: Date) => dateTime.format(value);
export const pakistanYear = (value = new Date()) => Number(inPakistan({ year: 'numeric' }).format(value));

export const daysText = (min: number, max: number) => (min === max ? `${min} days` : `${min}–${max} days`);
