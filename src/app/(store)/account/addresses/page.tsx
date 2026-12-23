import type { Metadata } from 'next';
import { AddressBook } from '@/components/account/AddressBook';
import { db } from '@/server/db';
import { requireAccount } from '@/server/session';

export const metadata: Metadata = { title: 'Your addresses' };

export default async function AddressesPage() {
  const { customerId, name, phone } = await requireAccount('/account/addresses');
  const addresses = await db().address.findMany({
    where: { customerId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      label: true,
      recipient: true,
      phone: true,
      line1: true,
      landmark: true,
      city: true,
      isDefault: true,
    },
  });
  return (
    <div className="grid gap-6">
      <h1 className="type-h1">Your addresses</h1>
      <AddressBook addresses={addresses} person={{ name, phone: phone ?? '' }} />
    </div>
  );
}
