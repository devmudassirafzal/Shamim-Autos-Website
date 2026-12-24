import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader, Panel, Tag } from '@/components/admin/ui';
import { formatDate } from '@/lib/admin-format';
import { listPolicies } from '@/server/admin/content';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Policies' };

export default async function PoliciesPage() {
  await requireAdmin('content', '/admin/content/policies');
  const policies = await listPolicies();
  return (
    <>
      <PageHeader
        back={{ href: '/admin/content', label: 'Content' }}
        title="Policies"
        text="A policy page shows on the site once it is published. Until then its link says it is being written."
      />
      <Panel>
        <ul className="grid gap-2">
          {policies.map((policy) => (
            <li key={policy.slug}>
              <Link
                href={`/admin/content/policies/${policy.slug}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-4 py-3 hover:border-line-strong"
              >
                <span className="font-medium">{policy.title}</span>
                <span className="flex items-center gap-3 text-muted type-small">
                  {policy.updatedAt && <span>Saved {formatDate(policy.updatedAt)}</span>}
                  <Tag tone={policy.isPublished ? 'good' : 'warn'}>
                    {policy.isPublished ? 'Published' : 'Not published'}
                  </Tag>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
