'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveOrderToAccount } from '@/actions/account';
import { Button } from '@/components/ui/button';
import { OFFLINE } from '@/lib/action-result';

/** Adds a guest order to the signed-in account. The private link proves it is theirs. */
export function SaveOrder({ number, accessKey }: { number: string; accessKey: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<string>();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-raised p-4">
      <p className="type-body">{problem ?? 'You placed this order as a guest. Keep it in your account?'}</p>
      <Button
        size="sm"
        variant="secondary"
        loading={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await saveOrderToAccount(number, accessKey).catch(
              () => ({ ok: false, message: OFFLINE }) as const,
            );
            if (result.ok) router.refresh();
            else setProblem(result.message);
          })
        }
      >
        Save to my account
      </Button>
    </div>
  );
}
