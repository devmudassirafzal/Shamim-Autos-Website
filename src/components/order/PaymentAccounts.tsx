import { CopyRow } from '@/components/ui/copy-row';
import type { AccountInfo } from '@/server/order-view';

/** Where to send the money, with copy buttons. */
export const PaymentAccounts = ({ accounts }: { accounts: AccountInfo[] }) => (
  <div className="grid gap-3">
    {accounts[0]?.instructions && (
      <p className="whitespace-pre-line text-muted type-small">{accounts[0].instructions}</p>
    )}
    {accounts.map((account) => (
      <div key={account.method + account.number} className="grid gap-2 sm:grid-cols-2">
        {account.bankName && <CopyRow label="Bank" value={account.bankName} />}
        <CopyRow label="Account title" value={account.title} />
        <CopyRow
          label={account.method === 'BANK_TRANSFER' ? 'IBAN' : 'Mobile number'}
          value={account.number}
        />
      </div>
    ))}
  </div>
);
