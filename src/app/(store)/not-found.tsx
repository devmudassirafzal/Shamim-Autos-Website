import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { Button, WhatsAppButton } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { whatsappLink } from '@/config/site';

export default function NotFound() {
  return (
    <div className="container-page py-section">
      <EmptyState
        as="h1"
        icon={SearchX}
        title="We can't find that page"
        description="The link may be old or mistyped. Start from the shop, or tell us what you were looking for."
        action={
          <>
            <Button asChild>
              <Link href="/shop">Go to the shop</Link>
            </Button>
            <WhatsAppButton href={whatsappLink()}>Ask on WhatsApp</WhatsAppButton>
          </>
        }
      />
    </div>
  );
}
