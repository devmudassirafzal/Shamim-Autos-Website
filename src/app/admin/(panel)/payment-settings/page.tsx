import type { Metadata } from 'next';
import { AccountList, PaymentMethodsForm } from '@/components/admin/money/PaymentSettings';
import { PageHeader, Panel } from '@/components/admin/ui';
import { listAccounts } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';
import { getSetting } from '@/server/settings';

export const metadata: Metadata = { title: 'Payment settings' };

export default async function PaymentsPage() {
  await requireAdmin('money', '/admin/payment-settings');
  const [settings, accounts] = await Promise.all([getSetting('payments'), listAccounts()]);
  const accountCounts: Record<string, number> = {};
  for (const account of accounts)
    if (account.isActive) accountCounts[account.method] = (accountCounts[account.method] ?? 0) + 1;

  return (
    <>
      <PageHeader
        title="Payment settings"
        text="Which ways to pay checkout offers, and where customers send money."
      />
      <div className="grid gap-4 lg:gap-6 xl:grid-cols-2">
        <Panel title="Ways to pay" className="self-start">
          <PaymentMethodsForm initial={settings} accountCounts={accountCounts} />
        </Panel>
        <Panel title="Accounts" className="self-start">
          <p className="text-muted type-small">
            Customers see these after choosing JazzCash, EasyPaisa or bank transfer, with copy buttons.
          </p>
          <AccountList accounts={accounts} />
        </Panel>
      </div>
    </>
  );
}
