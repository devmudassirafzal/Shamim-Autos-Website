import type { Metadata } from 'next';
import { OrderList } from '@/components/account/OrderList';
import { listCustomerOrders } from '@/server/order-view';
import { requireAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Your orders' };

export default async function OrdersPage() {
  const { customerId } = await requireAccount('/account/orders');
  return (
    <div className="grid gap-6">
      <h1 className="type-h1">Your orders</h1>
      <OrderList orders={await listCustomerOrders(customerId)} />
    </div>
  );
}
