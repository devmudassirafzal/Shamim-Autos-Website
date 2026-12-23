import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { OrderDetail } from '@/components/order/OrderDetail';
import { getCustomerOrder } from '@/server/order-view';
import { requireAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Your order' };

type Props = { params: Promise<{ number: string }> };

export default async function AccountOrderPage({ params }: Props) {
  const { number } = await params;
  const { customerId } = await requireAccount(`/account/orders/${number}`);
  const order = await getCustomerOrder(number, customerId);
  if (!order) notFound();
  return <OrderDetail order={order} />;
}
