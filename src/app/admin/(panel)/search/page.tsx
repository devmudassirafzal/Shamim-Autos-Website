import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageHeader, Panel, Tag } from '@/components/admin/ui';
import { formatDateTime } from '@/lib/admin-format';
import { can } from '@/lib/admin-roles';
import { formatPaisa } from '@/lib/money';
import { STATUS_LABEL } from '@/lib/order-status';
import { listCustomers } from '@/server/admin/customers';
import { listBookings, listOrders } from '@/server/admin/lists';
import { listProducts, productFilters } from '@/server/admin/products';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Search' };

const SHOWN = 6;

/** The top bar's search: orders, bookings and, for roles that may see them, customers and products. */
export default async function SearchPage({ searchParams }: PageProps<'/admin/search'>) {
  const admin = await requireAdmin('dashboard', '/admin/search');
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
  const catalogue = can(admin.role, 'catalogue');
  const people = can(admin.role, 'customers');
  const [orders, bookings, customers, products] = q
    ? await Promise.all([
        listOrders({ q }),
        listBookings({ q }),
        people ? listCustomers({ q }) : Promise.resolve(null),
        catalogue ? listProducts(productFilters({ q })) : Promise.resolve(null),
      ])
    : [null, null, null, null];
  const query = encodeURIComponent(q);
  const nothing = q && !orders?.total && !bookings?.total && !customers?.total && !products?.total;
  const covered = ['Orders', 'bookings', people && 'customers', catalogue && 'products'].filter(Boolean);

  return (
    <>
      <PageHeader
        title={q ? `Results for “${q}”` : 'Search'}
        text={`${covered.slice(0, -1).join(', ')} and ${covered.at(-1)}.`}
      />
      {!q && (
        <Empty
          title="Type in the search box above"
          text="An order number, a customer's name or mobile, a booking reference, or a product name or SKU."
        />
      )}
      {nothing && (
        <Empty
          title="Nothing found"
          text="Check the spelling, or search for a mobile number like 03001234567."
        />
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {orders && orders.total > 0 && (
          <Panel
            title={`Orders (${orders.total})`}
            action={
              orders.total > SHOWN ? (
                <Link href={`/admin/orders?q=${query}`} className="text-accent-ink type-small">
                  See all
                </Link>
              ) : undefined
            }
          >
            <ul className="grid gap-1">
              {orders.rows.slice(0, SHOWN).map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="flex items-center gap-3 rounded-control p-2 hover:bg-hover"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="font-mono">{order.number}</span> · {order.contactName}
                      <span className="block text-muted type-small">{formatDateTime(order.createdAt)}</span>
                    </span>
                    <Tag tone="info">{STATUS_LABEL[order.status]}</Tag>
                    <span className="tabular-nums">{formatPaisa(order.totalPaisa)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {bookings && bookings.total > 0 && (
          <Panel
            title={`Bookings (${bookings.total})`}
            action={
              bookings.total > SHOWN ? (
                <Link href={`/admin/bookings?q=${query}`} className="text-accent-ink type-small">
                  See all
                </Link>
              ) : undefined
            }
          >
            <ul className="grid gap-1">
              {bookings.rows.slice(0, SHOWN).map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/admin/bookings/${booking.id}`}
                    className="block rounded-control p-2 hover:bg-hover"
                  >
                    <span className="font-mono">{booking.reference}</span> · {booking.contactName}
                    <span className="block text-muted type-small">
                      {booking.service.name} · {formatDateTime(booking.startsAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {customers && customers.total > 0 && (
          <Panel
            title={`Customers (${customers.total})`}
            action={
              customers.total > SHOWN ? (
                <Link href={`/admin/customers?q=${query}`} className="text-accent-ink type-small">
                  See all
                </Link>
              ) : undefined
            }
          >
            <ul className="grid gap-1">
              {customers.rows.slice(0, SHOWN).map((customer) => (
                <li key={customer.id}>
                  <Link
                    href={`/admin/customers/${customer.id}`}
                    className="flex items-center gap-3 rounded-control p-2 hover:bg-hover"
                  >
                    <span className="min-w-0 flex-1">
                      {customer.name}
                      <span className="block font-mono text-muted type-small">{customer.phone}</span>
                    </span>
                    <span className="text-muted tabular-nums type-small">
                      {customer.orders} order{customer.orders === 1 ? '' : 's'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {products && products.total > 0 && (
          <Panel
            title={`Products (${products.total})`}
            action={
              products.total > SHOWN ? (
                <Link href={`/admin/products?q=${query}`} className="text-accent-ink type-small">
                  See all
                </Link>
              ) : undefined
            }
          >
            <ul className="grid gap-1">
              {products.rows.slice(0, SHOWN).map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/admin/products/${product.id}`}
                    className="block rounded-control p-2 hover:bg-hover"
                  >
                    {product.name}
                    <span className="block font-mono text-muted type-small">{product.sku}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </>
  );
}
