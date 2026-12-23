/**
 * Staff tool for orders until the admin panel exists.
 *
 *   pnpm order SA-2026-000123                      show the order and what can be done next
 *   pnpm order SA-2026-000123 verify               the payment arrived
 *   pnpm order SA-2026-000123 reject "reason"      the payment could not be found
 *   pnpm order SA-2026-000123 confirmed            move to a status (confirmed, packed, delivered, cancelled …)
 *   pnpm order SA-2026-000123 shipped TCS 7712345  courier and tracking number
 *
 * Each change emails the customer when there is a message for it, and prints a WhatsApp link with the same text.
 */
import 'dotenv/config';
import { registerHooks } from 'node:module';

// The server modules refuse to load outside Next.js. This script is server code too, so let them.
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === 'server-only'
      ? { url: 'data:text/javascript,', shortCircuit: true }
      : next(specifier, context),
});

const { db } = await import('../src/server/db');
const { changeOrderStatus, rejectPayment, verifyPayment } = await import('../src/server/orders');
const { emailOrderUpdate, eventForStatus, orderLink, whatsappUpdateLink } =
  await import('../src/server/order-notify');
const { privateFileUrl } = await import('../src/server/private-files');
const { nextStatuses, parseOrderNumber, STATUS_LABEL } = await import('../src/lib/order-status');
const { formatPaisa } = await import('../src/lib/money');

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const [typedNumber = '', action, ...rest] = process.argv.slice(2);
const number =
  parseOrderNumber(typedNumber) ?? stop('Start with an order number, for example: pnpm order SA-2026-000123');
const find = () =>
  db().order.findFirst({
    where: { number, deletedAt: null },
    include: { payments: { orderBy: { createdAt: 'desc' }, take: 1 } },
  });
let order = (await find()) ?? stop(`${number} was not found.`);
const actor = { name: 'Shop (command line)' };

if (action) {
  const status = action.toUpperCase().replaceAll('-', '_') as keyof typeof STATUS_LABEL;
  let event;
  let result;
  if (action === 'verify') {
    result = await verifyPayment(order.id, actor);
    event = 'paymentVerified' as const;
  } else if (action === 'reject') {
    result = await rejectPayment(order.id, actor, rest.join(' '));
    event = 'paymentRejected' as const;
  } else if (status in STATUS_LABEL) {
    const [courier, trackingNumber] = rest;
    result = await changeOrderStatus(order.id, { to: status, actor, courier, trackingNumber });
    event = eventForStatus(status);
  } else stop(`"${action}" is not something this tool can do.`);

  if (!result!.ok) stop(result!.message);
  order = (await find())!;
  console.log(`${number} is now: ${STATUS_LABEL[order.status]}`);
  if (event) {
    console.log(
      (await emailOrderUpdate(order.id, event)) ? 'The customer was emailed.' : 'No email was sent.',
    );
    console.log(`Send it on WhatsApp:\n${await whatsappUpdateLink(order.id, event)}`);
  }
} else {
  const [payment] = order.payments;
  console.log(
    [
      `${number}: ${STATUS_LABEL[order.status]}, ${formatPaisa(order.totalPaisa)}, ${order.paymentMethod}, ${order.paymentStatus}`,
      `${order.contactName}, ${order.contactPhone}`,
      payment?.reference && `Transaction ID: ${payment.reference}`,
      payment?.proofCloudinaryId && `Screenshot: ${privateFileUrl(payment.proofCloudinaryId)}`,
      `Customer's page: ${orderLink(order)}`,
      `Next: ${[order.paymentStatus === 'PROOF_SUBMITTED' && 'verify, reject', ...nextStatuses(order.status, order).map((item) => item.toLowerCase())].filter(Boolean).join(', ') || 'nothing, this order is finished'}`,
    ]
      .filter(Boolean)
      .join('\n'),
  );
}
await db().$disconnect();
