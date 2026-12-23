'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/button';

/** Adds the next page below the current one. The address keeps the page, so back and shared links show the same list. */
export function LoadMore({ href, remaining }: { href: string; remaining: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="secondary"
      loading={pending}
      onClick={() => startTransition(() => router.push(href, { scroll: false }))}
    >
      Load more <span className="text-muted">({remaining} more)</span>
    </Button>
  );
}
