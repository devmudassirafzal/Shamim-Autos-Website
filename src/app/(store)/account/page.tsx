import { Car, House } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { OrderList } from '@/components/account/OrderList';
import { vehicleLabel, vehicleParams } from '@/lib/vehicle';
import { db } from '@/server/db';
import { listGarage } from '@/server/garage';
import { listCustomerOrders } from '@/server/order-view';
import { requireAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Your account' };

const LINK = 'w-fit font-medium text-accent-ink type-small hover:underline';
const CARD = 'grid content-start gap-3 rounded-card border border-line bg-surface p-5';

export default async function AccountPage() {
  const { customerId, name } = await requireAccount('/account');
  const [orders, [car], address] = await Promise.all([
    listCustomerOrders(customerId, 3),
    listGarage(customerId),
    db().address.findFirst({ where: { customerId, isDefault: true } }),
  ]);
  return (
    <div className="grid gap-8">
      <header className="grid gap-1">
        <h1 className="type-h1">Hello, {name.split(' ')[0]}</h1>
        <p className="text-muted type-body">Your orders, cars and addresses in one place.</p>
      </header>
      <section aria-labelledby="recent" className="grid gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="recent" className="type-h3">
            Latest orders
          </h2>
          {orders.length > 0 && (
            <Link href="/account/orders" className={LINK}>
              All orders
            </Link>
          )}
        </div>
        <OrderList orders={orders} />
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        <section aria-labelledby="car" className={CARD}>
          <h2 id="car" className="flex items-center gap-2 type-h4">
            <Car className="size-5 text-accent-ink" aria-hidden /> Your car
          </h2>
          <p className="text-muted type-body">
            {car ? vehicleLabel(car) : 'Save your car to see which parts fit it.'}
          </p>
          <span className="flex flex-wrap gap-4">
            {car && (
              <Link
                href={`/shop?${new URLSearchParams(vehicleParams(car))}`}
                prefetch={false}
                className={LINK}
              >
                Parts for this car
              </Link>
            )}
            <Link href="/account/garage" className={LINK}>
              {car ? 'Open my garage' : 'Add a car'}
            </Link>
          </span>
        </section>
        <section aria-labelledby="address" className={CARD}>
          <h2 id="address" className="flex items-center gap-2 type-h4">
            <House className="size-5 text-accent-ink" aria-hidden /> Default address
          </h2>
          <p className="wrap-anywhere text-muted type-body">
            {address ? `${address.line1}, ${address.city}` : 'Save an address to check out faster.'}
          </p>
          <Link href="/account/addresses" className={LINK}>
            {address ? 'Manage addresses' : 'Add an address'}
          </Link>
        </section>
      </div>
    </div>
  );
}
