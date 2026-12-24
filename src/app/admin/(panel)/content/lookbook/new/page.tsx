import type { Metadata } from 'next';
import { LookbookForm } from '@/components/admin/content/LookbookAndServices';
import { PageHeader, Panel } from '@/components/admin/ui';
import { productOptions } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'New look' };

export default async function NewLookPage() {
  await requireAdmin('content', '/admin/content/lookbook/new');
  const products = await productOptions();
  return (
    <>
      <PageHeader back={{ href: '/admin/content/lookbook', label: 'Lookbook' }} title="New look" />
      <Panel className="max-w-4xl">
        <LookbookForm
          itemId={null}
          products={products}
          initial={{
            title: '',
            slug: '',
            description: '',
            vehicle: '',
            coverUrl: '',
            beforeUrl: '',
            mediaUrls: [],
            productIds: [],
            status: 'DRAFT',
            sortOrder: '0',
          }}
        />
      </Panel>
    </>
  );
}
