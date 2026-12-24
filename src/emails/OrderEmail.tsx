import { Section, Text } from 'react-email';
import { formatPaisa } from '@/lib/money';
import type { OrderEvent } from '@/lib/order-messages';
import { daysText, isManualPayment, PAYMENT_LABEL, type PaymentMethod } from '@/lib/order-status';
import { Action, C, EmailLayout, Line, Panel, Paragraph } from './Layout';

export type OrderEmailProps = {
  event: OrderEvent;
  order: {
    number: string;
    contactName: string;
    paymentMethod: PaymentMethod;
    subtotalPaisa: number;
    discountPaisa: number;
    shippingPaisa: number;
    codFeePaisa: number;
    totalPaisa: number;
    couponCode: string | null;
    courier: string | null;
    trackingNumber: string | null;
    refundedPaisa?: number;
    minDays: number | null;
    maxDays: number | null;
    deliveryMethod: 'COURIER' | 'PICKUP';
    items: { name: string; variantName: string | null; quantity: number; unitPricePaisa: number }[];
  };
  link: string;
  rejectReason?: string | null;
};

const COPY: Record<OrderEvent, { subject: string; title: string; text: string; button: string }> = {
  placed: {
    subject: 'We have your order',
    title: 'Thank you for your order',
    text: 'We have received your order and will confirm it soon.',
    button: 'View your order',
  },
  paymentVerified: {
    subject: 'Payment received for order',
    title: 'Your payment is verified',
    text: 'Your payment has arrived. We are getting your order ready now.',
    button: 'View your order',
  },
  paymentRejected: {
    subject: 'Please check your payment for order',
    title: 'We could not match your payment',
    text: 'We checked our account but could not find this payment. Please send us the correct screenshot, or message us and we will sort it out together.',
    button: 'Send a new screenshot',
  },
  confirmed: {
    subject: 'Confirmed: order',
    title: 'Your order is confirmed',
    text: 'We have checked your order and are getting it ready. We will tell you when it leaves us.',
    button: 'View your order',
  },
  packed: {
    subject: 'Packed: order',
    title: 'Your order is packed',
    text: 'Your parts are packed and will leave us soon.',
    button: 'View your order',
  },
  shipped: {
    subject: 'On its way: order',
    title: 'Your order is on its way',
    text: 'We have handed your parcel to the courier. They may call you before they deliver.',
    button: 'Track your order',
  },
  readyForPickup: {
    subject: 'Ready to collect: order',
    title: 'Your order is ready to collect',
    text: 'Come and collect it from our shop. Bring your order number.',
    button: 'View your order',
  },
  delivered: {
    subject: 'Delivered: order',
    title: 'Your order was delivered',
    text: 'We hope everything fits and looks great. How did we do? Your review helps other drivers choose the right part.',
    button: 'Tell us how we did',
  },
  cancelled: {
    subject: 'Cancelled: order',
    title: 'Your order was cancelled',
    text: 'This order has been cancelled. If you did not ask for this, or you already paid, reply on WhatsApp and we will sort it out.',
    button: 'View your order',
  },
  returned: {
    subject: 'Return received for order',
    title: 'We have your return',
    text: 'The items you sent back have arrived. If a refund is due, we will tell you when it is sent.',
    button: 'View your order',
  },
  refunded: {
    subject: 'Refund sent for order',
    title: 'Your refund is on its way',
    text: 'We have sent your refund. Depending on your bank or wallet, it can take a few days to arrive.',
    button: 'View your order',
  },
};

export const orderEmailSubject = (event: OrderEvent, number: string) => `${COPY[event].subject} ${number}`;

export function OrderEmail({ event, order, link, rejectReason }: OrderEmailProps) {
  const copy = COPY[event];
  const needsPayment = event === 'placed' && isManualPayment(order.paymentMethod);

  return (
    <EmailLayout preview={`${copy.title}: ${order.number}`} title={copy.title}>
      <Paragraph>Hi {order.contactName},</Paragraph>
      <Paragraph>{copy.text}</Paragraph>
      {rejectReason && <Paragraph>Note from us: {rejectReason}</Paragraph>}
      {event === 'refunded' && order.refundedPaisa ? (
        <Paragraph>Amount refunded: {formatPaisa(order.refundedPaisa)}</Paragraph>
      ) : null}
      <Panel>
        <Text style={{ margin: 0, fontSize: 13, letterSpacing: 1, color: C.muted }}>ORDER NUMBER</Text>
        <Text style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 700, color: C.neon }}>
          {order.number}
        </Text>
        {event === 'shipped' && (
          <Section style={{ marginTop: 16 }}>
            <Line label="Courier" value={order.courier ?? ''} />
            <Line label="Tracking number" value={order.trackingNumber ?? ''} />
          </Section>
        )}
      </Panel>

      {event === 'placed' && (
        <Section style={{ marginBottom: 24 }}>
          {order.items.map((item) => (
            <Line
              key={`${item.name}-${item.variantName}`}
              label={`${item.quantity} × ${item.name}${item.variantName ? `, ${item.variantName}` : ''}`}
              value={formatPaisa(item.unitPricePaisa * item.quantity)}
            />
          ))}
          <Section style={{ borderTop: `1px solid ${C.line}`, marginTop: 8, paddingTop: 8 }}>
            <Line label="Subtotal" value={formatPaisa(order.subtotalPaisa)} />
            {order.discountPaisa > 0 && (
              <Line label={`Discount (${order.couponCode})`} value={formatPaisa(-order.discountPaisa)} />
            )}
            <Line
              label={order.deliveryMethod === 'PICKUP' ? 'Store pickup' : 'Delivery'}
              value={order.shippingPaisa ? formatPaisa(order.shippingPaisa) : 'Free'}
            />
            {order.codFeePaisa > 0 && (
              <Line label="Cash on Delivery fee" value={formatPaisa(order.codFeePaisa)} />
            )}
            <Line label="Total" value={formatPaisa(order.totalPaisa)} strong />
          </Section>
          <Paragraph muted>
            Payment: {PAYMENT_LABEL[order.paymentMethod]}.
            {order.minDays !== null &&
              order.maxDays !== null &&
              ` Delivery in about ${daysText(order.minDays, order.maxDays)}.`}
          </Paragraph>
        </Section>
      )}
      {needsPayment && (
        <Paragraph>
          <strong>One more step:</strong> if you have not sent your payment screenshot yet, open your order to
          see our account details and upload it. We start on your order once the payment is verified.
        </Paragraph>
      )}
      <Action href={link}>{needsPayment ? 'Open order and upload payment' : copy.button}</Action>
    </EmailLayout>
  );
}
