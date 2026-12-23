import type { Metadata } from 'next';
import { PaymentCheck } from '@/components/admin/PaymentCheck';
import { Empty, PageHeader, Tag } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/admin-format';
import { formatPaisa } from '@/lib/money';
import { PAYMENT_LABEL } from '@/lib/order-status';
import { listPaymentsToCheck, reusedReferences } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Payment checks' };

export default async function PaymentsPage() {
  await requireAdmin('orders', '/admin/payments');
  const orders = await listPaymentsToCheck();
  const reused = await reusedReferences(
    orders.flatMap((order) => order.payments.map((payment) => payment.reference ?? '')).filter(Boolean),
  );

  return (
    <>
      <PageHeader
        title="Payment checks"
        text="JazzCash, EasyPaisa and bank transfer screenshots waiting to be checked, oldest first. Check each one against your account before you verify it."
      />
      {orders.length ? (
        <ul className="grid gap-4 lg:grid-cols-2">
          {orders.map((order) => {
            const payment = order.payments[0];
            return (
              <li key={order.id} className="grid gap-4 rounded-card border border-line bg-surface p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono font-bold">{order.number}</p>
                    <p className="text-muted type-small">
                      {order.contactName} · {order.contactPhone}
                    </p>
                  </div>
                  <p className="tabular-nums type-h4">{formatPaisa(order.totalPaisa)}</p>
                </div>
                <dl className="grid grid-cols-2 gap-2 type-small">
                  <dt className="text-muted">Method</dt>
                  <dd>{PAYMENT_LABEL[order.paymentMethod]}</dd>
                  <dt className="text-muted">Transaction ID</dt>
                  <dd className="flex flex-wrap items-center gap-2 font-mono">
                    {payment?.reference ?? 'Not given'}
                    {payment?.reference && reused.has(payment.reference) && (
                      <Tag tone="bad">Used on another order</Tag>
                    )}
                  </dd>
                  <dt className="text-muted">Sent</dt>
                  <dd>{payment?.submittedAt ? formatDateTime(payment.submittedAt) : 'Unknown'}</dd>
                </dl>
                <PaymentCheck orderId={order.id} hasProof={Boolean(payment?.proofCloudinaryId)} />
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty
          title="Nothing to check"
          text="When a customer sends a payment screenshot, it shows here and in the alerts."
        />
      )}
    </>
  );
}
