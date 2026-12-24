import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LookbookForm } from '@/components/admin/content/LookbookAndServices';
import { PageHeader, Panel } from '@/components/admin/ui';
import { getLookbookAdmin } from '@/server/admin/content';
import { productOptions } from '@/server/admin/money';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Look' };

export default async function LookPage({ params }: PageProps<'/admin/content/lookbook/[id]'>) {
  const { id } = await params;
  await requireAdmin('content', `/admin/content/lookbook/${id}`);
  const [item, products] = await Promise.all([getLookbookAdmin(id), productOptions()]);
  if (!item) notFound();
  return (
    <>
      <PageHeader back={{ href: '/admin/content/lookbook', label: 'Lookbook' }} title={item.title} />
      <Panel className="max-w-4xl">
        <LookbookForm
          itemId={item.id}
          products={products}
          initial={{
            title: item.title,
            slug: item.slug,
            description: item.description ?? '',
            vehicle: item.vehicle ?? '',
            coverUrl: item.coverUrl,
            beforeUrl: item.beforeUrl ?? '',
            mediaUrls: item.mediaUrls,
            productIds: item.products.map(({ productId }) => productId),
            status: item.status,
            sortOrder: String(item.sortOrder),
          }}
        />
      </Panel>
    </>
  );
}
