'use client';

import { CircleAlert, CircleCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type SubmitEvent, useState } from 'react';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { whatsappLink } from '@/config/site';
import { formatPaisa } from '@/lib/money';
import { PAYMENT_LABEL, type PaymentMethod } from '@/lib/order-status';
import { uploadProof } from '@/lib/upload-proof';
import type { AccountInfo } from '@/server/order-view';
import { PaymentAccounts } from './PaymentAccounts';
import { ProofFields } from './ProofFields';

type PaymentProofProps = {
  number: string;
  /** Private link key. Not needed for the signed-in owner of the order. */
  accessKey?: string;
  method: PaymentMethod;
  total: number;
  accounts: AccountInfo[];
  rejectReason?: string | null;
};

/** "Pay and send the screenshot" for transfers that have not been reported yet. */
export function PaymentProof({
  number,
  accessKey,
  method,
  total,
  accounts,
  rejectReason,
}: PaymentProofProps) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) return setError('Choose a screenshot or receipt first.');
    setError(undefined);
    setSending(true);
    const result = await uploadProof({ number, key: accessKey, file, reference });
    setSending(false);
    if (!result.ok) return setError(result.message);
    setDone(true);
    router.refresh();
  };

  if (done)
    return (
      <p
        role="status"
        className="flex items-start gap-3 rounded-card border border-line-strong bg-surface p-5 type-body"
      >
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-accent-ink" aria-hidden />
        We have your screenshot. We will check it and confirm your order.
      </p>
    );

  return (
    <section
      aria-labelledby="pay-title"
      className="grid gap-5 rounded-card border border-accent-ink/60 bg-surface p-5 sm:p-6"
    >
      <div className="grid gap-2">
        <h2 id="pay-title" className="type-h3">
          Send {formatPaisa(total)} with {PAYMENT_LABEL[method]}
        </h2>
        {rejectReason !== undefined && rejectReason !== null && (
          <p className="flex items-start gap-2 text-danger-ink type-body">
            <CircleAlert className="mt-1 size-4 shrink-0" aria-hidden />
            We could not match your last payment{rejectReason && `: ${rejectReason}`}. Please send the correct
            screenshot.
          </p>
        )}
        <p className="text-muted type-body">
          Pay to this account, then upload the screenshot here. We start on your order once we have checked
          it.
        </p>
      </div>
      <PaymentAccounts accounts={accounts} />
      <form onSubmit={submit} noValidate className="grid gap-4">
        <ProofFields
          file={file}
          onFile={setFile}
          reference={reference}
          onReference={setReference}
          fileError={error}
        />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" loading={sending}>
            Send screenshot
          </Button>
          <WhatsAppButton
            href={whatsappLink(`Hi Shamim Autos, here is my payment screenshot for order ${number}.`)}
          >
            Send on WhatsApp instead
          </WhatsAppButton>
        </div>
      </form>
    </section>
  );
}
