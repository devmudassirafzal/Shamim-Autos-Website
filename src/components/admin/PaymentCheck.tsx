'use client';

import { ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { rejectPaymentAction, verifyPaymentAction } from '@/actions/admin-orders';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';
import { toast } from '@/lib/toast';

export function PaymentCheck({ orderId, hasProof }: { orderId: string; hasProof: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const finish = (result: Awaited<ReturnType<typeof verifyPaymentAction>>, done: string) => {
    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast.success(
      done,
      result.whatsapp
        ? {
            action: { label: 'WhatsApp', onClick: () => window.open(result.whatsapp!, '_blank', 'noopener') },
          }
        : undefined,
    );
    router.refresh();
  };

  return (
    <div className="grid gap-3">
      {hasProof && (
        <a
          href={`/admin/files/payment/${orderId}`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-2 justify-self-start text-accent-ink underline underline-offset-4 type-small"
        >
          Open the screenshot <ExternalLink aria-hidden className="size-4" />
        </a>
      )}
      {rejecting ? (
        <div className="grid gap-3">
          <Field
            label="Why is it rejected?"
            htmlFor={`reason-${orderId}`}
            hint="The customer sees this and can send another screenshot."
            error={error}
          >
            <Textarea
              id={`reason-${orderId}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={2}
              maxLength={300}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              size="sm"
              loading={pending}
              onClick={() =>
                start(async () =>
                  finish(
                    await rejectPaymentAction(orderId, reason),
                    'Payment rejected. The customer has been told.',
                  ),
                )
              }
            >
              Reject payment
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
              Back
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            loading={pending}
            onClick={() =>
              start(async () =>
                finish(await verifyPaymentAction(orderId), 'Payment verified. The customer has been told.'),
              )
            }
          >
            Verify payment
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setRejecting(true)}>
            Reject
          </Button>
        </div>
      )}
      {error && !rejecting && (
        <p role="alert" className="text-danger-ink type-small">
          {error}
        </p>
      )}
    </div>
  );
}
