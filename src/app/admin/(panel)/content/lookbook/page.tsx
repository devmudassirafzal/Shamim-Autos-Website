import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Empty, PageHeader, Panel, Tag } from '@/components/admin/ui';
import { Button } from '@/components/ui/button';
import { listLookbookAdmin } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Lookbook' };

const STATUS = { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' } as const;

export default async function LookbookAdminPage() {
  await requireAdmin('content', '/admin/content/lookbook');
  const items = await listLookbookAdmin();
  const add = (
    <Button asChild size="sm">
      <Link href="/admin/content/lookbook/new">
        <Plus aria-hidden /> New look
      </Link>
    </Button>
  );
  return (
    <>
      <PageHeader back={{ href: '/admin/content', label: 'Content' }} title="Lookbook" actions={add} />
      <Panel>
        {items.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/admin/content/lookbook/${item.id}`}
                  className="grid gap-2 rounded-card border border-line p-2 hover:border-line-strong"
                >
                  <span className="relative aspect-[4/3] overflow-hidden rounded-control bg-raised">
                    <Image
                      src={item.coverUrl}
                      alt=""
                      fill
                      sizes="(min-width: 1280px) 30vw, (min-width: 640px) 45vw, 90vw"
                      className="object-cover"
                    />
                  </span>
                  <span className="flex flex-wrap items-center gap-2 px-1 pb-1">
                    <span className="font-medium">{item.title}</span>
                    <Tag tone={item.status === 'PUBLISHED' ? 'good' : 'muted'}>{STATUS[item.status]}</Tag>
                    {item.isDemo && <Tag tone="info">Sample</Tag>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title="No looks yet"
            text="Show off finished cars with before and after pictures."
            action={add}
          />
        )}
      </Panel>
    </>
  );
}
