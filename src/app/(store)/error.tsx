'use client';

import { Button, WhatsAppButton } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/states';
import { whatsappLink } from '@/config/site';

export default function StoreError({ reset }: { reset: () => void }) {
  return (
    <div className="container-page py-section">
      <ErrorState
        as="h1"
        title="This page didn't load"
        description="Something went wrong on our side. Try again, or message us and we will help you directly."
        action={
          <>
            <Button onClick={reset}>Try again</Button>
            <WhatsAppButton href={whatsappLink()}>Ask on WhatsApp</WhatsAppButton>
          </>
        }
      />
    </div>
  );
}
