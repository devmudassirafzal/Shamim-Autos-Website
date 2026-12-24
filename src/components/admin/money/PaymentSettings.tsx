'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Controller } from 'react-hook-form';
import { accountAction, deleteAccountAction, paymentSettingsAction } from '@/actions/admin-money';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/choice';
import { Field, Textarea } from '@/components/ui/field';
import { FormMessage } from '@/components/ui/form-message';
import { TextField } from '@/components/ui/text-field';
import { useActionForm } from '@/hooks/use-action-form';
import { toast } from '@/lib/toast';
import {
  type AccountInput,
  accountSchema,
  type PaymentSettingsInput,
  paymentSettingsSchema,
} from '@/schemas/admin-money';

const METHODS = [
  { key: 'COD', name: 'Cash on Delivery', placeholder: '' },
  {
    key: 'JAZZCASH',
    name: 'JazzCash',
    placeholder: 'For example: Send the total, then upload the screenshot.',
  },
  {
    key: 'EASYPAISA',
    name: 'EasyPaisa',
    placeholder: 'For example: Send the total, then upload the screenshot.',
  },
  {
    key: 'BANK_TRANSFER',
    name: 'Bank transfer',
    placeholder: 'For example: Use your order number as the reference.',
  },
] as const;

export function PaymentMethodsForm({
  initial,
  accountCounts,
}: {
  initial: PaymentSettingsInput;
  accountCounts: Record<string, number>;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: paymentSettingsSchema,
    defaultValues: initial,
    action: paymentSettingsAction,
    onDone: (current) => {
      current.reset(current.getValues());
      toast.success('Payment settings saved.');
      router.refresh();
    },
  });
  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      {METHODS.map((method) => (
        <fieldset
          key={method.key}
          className="grid gap-3 border-b border-line pb-5 last-of-type:border-0 last-of-type:pb-0"
        >
          <legend className="sr-only">{method.name}</legend>
          <Controller
            control={form.control}
            name={`${method.key}.enabled`}
            render={({ field }) => (
              <Switch label={`Offer ${method.name}`} checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
          {method.key !== 'COD' && !accountCounts[method.key] && (
            <p className="text-warn-ink type-small">
              Add an account below, or customers won&apos;t see {method.name} at checkout.
            </p>
          )}
          {method.key !== 'COD' && (
            <Field
              label={`${method.name} instructions`}
              htmlFor={`instructions-${method.key}`}
              hint="Shown with the account details at checkout and on the order page. Optional."
              error={form.formState.errors[method.key]?.instructions?.message}
            >
              <Textarea
                id={`instructions-${method.key}`}
                rows={2}
                maxLength={600}
                placeholder={method.placeholder}
                className="min-h-20"
                {...form.register(`${method.key}.instructions`)}
              />
            </Field>
          )}
        </fieldset>
      ))}
      {message && <FormMessage>{message}</FormMessage>}
      <Button
        type="submit"
        size="sm"
        loading={pending}
        disabled={!form.formState.isDirty}
        className="justify-self-start"
      >
        Save
      </Button>
    </form>
  );
}

export type AccountRow = {
  id: string;
  method: 'COD' | 'JAZZCASH' | 'EASYPAISA' | 'BANK_TRANSFER';
  title: string;
  number: string;
  bankName: string | null;
  isActive: boolean;
};

const METHOD_NAME = {
  COD: 'Cash',
  JAZZCASH: 'JazzCash',
  EASYPAISA: 'EasyPaisa',
  BANK_TRANSFER: 'Bank',
} as const;

export function AccountList({ accounts }: { accounts: AccountRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const remove = (account: AccountRow) => {
    if (!window.confirm(`Delete the ${METHOD_NAME[account.method]} account "${account.title}"?`)) return;
    start(async () => {
      const result = await deleteAccountAction(account.id);
      if (!result.ok) return toast.error(result.message);
      toast.success('Account deleted.');
      router.refresh();
    });
  };
  return (
    <div className="grid gap-3">
      <ul className="grid gap-2">
        {accounts.map((account) =>
          editing === account.id ? (
            <li key={account.id} className="rounded-control border border-line p-3">
              <AccountForm
                accountId={account.id}
                initial={{
                  method: account.method === 'COD' ? 'BANK_TRANSFER' : account.method,
                  title: account.title,
                  number: account.number,
                  bankName: account.bankName ?? '',
                  isActive: account.isActive,
                }}
                onClose={() => setEditing(null)}
              />
            </li>
          ) : (
            <li
              key={account.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-3 py-2"
            >
              <span className="min-w-0 type-small">
                <span className="font-medium">
                  {METHOD_NAME[account.method]}
                  {account.bankName ? `, ${account.bankName}` : ''}
                </span>
                {!account.isActive && <span className="text-muted"> (hidden)</span>}
                <span className="block break-all text-muted">
                  {account.title} · <span className="font-mono">{account.number}</span>
                </span>
              </span>
              <span className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Edit ${account.title}`}
                  onClick={() => setEditing(account.id)}
                >
                  <Pencil aria-hidden />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${account.title}`}
                  onClick={() => remove(account)}
                  disabled={pending}
                >
                  <Trash2 aria-hidden />
                </Button>
              </span>
            </li>
          ),
        )}
      </ul>
      {editing === 'new' ? (
        <div className="rounded-control border border-line p-3">
          <AccountForm
            accountId={null}
            initial={{ method: 'JAZZCASH', title: '', number: '', bankName: '', isActive: true }}
            onClose={() => setEditing(null)}
          />
        </div>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          className="justify-self-start"
          onClick={() => setEditing('new')}
        >
          <Plus aria-hidden /> Add an account
        </Button>
      )}
    </div>
  );
}

function AccountForm({
  accountId,
  initial,
  onClose,
}: {
  accountId: string | null;
  initial: AccountInput;
  onClose: () => void;
}) {
  const router = useRouter();
  const { form, submit, message, pending } = useActionForm({
    schema: accountSchema,
    defaultValues: initial,
    action: (values) => accountAction(accountId, values),
    onDone: () => {
      toast.success(accountId ? 'Account saved.' : 'Account added.');
      onClose();
      router.refresh();
    },
  });
  const method = form.watch('method');
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <Field label="Way to pay" htmlFor="account-method">
        <select
          id="account-method"
          className="h-12 w-full rounded-control border border-control bg-surface px-3 type-body"
          {...form.register('method')}
        >
          <option value="JAZZCASH">JazzCash</option>
          <option value="EASYPAISA">EasyPaisa</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
        </select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField form={form} name="title" label="Account title" autoComplete="off" />
        <TextField
          form={form}
          name="number"
          label={method === 'BANK_TRANSFER' ? 'IBAN' : 'Mobile number'}
          inputMode={method === 'BANK_TRANSFER' ? 'text' : 'tel'}
          autoComplete="off"
          spellCheck={false}
        />
        {method === 'BANK_TRANSFER' && (
          <TextField form={form} name="bankName" label="Bank" placeholder="Meezan Bank" />
        )}
      </div>
      <Controller
        control={form.control}
        name="isActive"
        render={({ field }) => (
          <Switch label="Show to customers" checked={field.value} onCheckedChange={field.onChange} />
        )}
      />
      {message && <FormMessage>{message}</FormMessage>}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={pending}>
          Save account
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
