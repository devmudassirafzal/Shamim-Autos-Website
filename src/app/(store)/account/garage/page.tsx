import type { Metadata } from 'next';
import { Garage } from '@/components/account/Garage';
import { listGarage } from '@/server/garage';
import { requireAccount } from '@/server/session';

export const metadata: Metadata = { title: 'My garage' };

export default async function GaragePage() {
  const { customerId } = await requireAccount('/account/garage');
  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="type-h1">My garage</h1>
        <p className="text-muted type-body">The shop shows what fits your default car.</p>
      </header>
      <Garage cars={await listGarage(customerId)} />
    </div>
  );
}
