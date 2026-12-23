import type { Metadata } from 'next';
import Link from 'next/link';
import { Empty, PageHeader, Panel, TableWrap, tableClasses } from '@/components/admin/ui';
import { Pagination } from '@/components/ui/pagination';
import { controlClasses } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/admin-format';
import { ACTION_LABEL, ENTITY_LABEL } from '@/lib/activity';
import { cn } from '@/lib/utils';
import { ACTIVITY_PAGE, listActivity } from '@/server/admin/activity';
import { hrefWith } from '@/server/admin/lists';
import { requireAdmin } from '@/server/admin/session';

export const metadata: Metadata = { title: 'Activity log' };

const show = (value: unknown) => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'string') return value.length > 80 ? `${value.slice(0, 80)}…` : value;
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
};

function Changes({ before, after }: { before: unknown; after: unknown }) {
  const old = (before ?? {}) as Record<string, unknown>;
  const now = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(old), ...Object.keys(now)])].filter((key) => key !== 'name');
  if (!keys.length) return null;
  return (
    <>
      <dl className="grid gap-x-3 gap-y-0.5 type-small sm:grid-cols-[auto_1fr]">
        {keys.slice(0, 8).map((key) => (
          <div key={key} className="contents">
            <dt className="text-muted">{key}</dt>
            <dd className="min-w-0 break-words">
              {key in old && (
                <>
                  <span className="text-muted line-through">{show(old[key])}</span> →{' '}
                </>
              )}
              {show(now[key])}
            </dd>
          </div>
        ))}
      </dl>
      {keys.length > 8 && <p className="mt-0.5 text-muted type-small">and {keys.length - 8} more</p>}
    </>
  );
}

export default async function ActivityPage({ searchParams }: PageProps<'/admin/activity'>) {
  await requireAdmin('activity', '/admin/activity');
  const params = await searchParams;
  const { rows, total, page, people, entities, filters } = await listActivity(params);
  const base = '/admin/activity';
  const select = cn(controlClasses, 'h-10 px-3 type-small');

  return (
    <>
      <PageHeader title="Activity log" text="Every change made in the admin: who, when and what changed." />
      <Panel>
        <form action={base} className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 type-small">
            Person
            <select name="user" defaultValue={filters.user} className={select}>
              <option value="">Everyone</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name ?? person.email}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 type-small">
            Kind
            <select name="entity" defaultValue={filters.entity} className={select}>
              <option value="">Everything</option>
              {entities.map((entity) => (
                <option key={entity} value={entity}>
                  {ENTITY_LABEL[entity] ?? entity}
                </option>
              ))}
            </select>
          </label>
          {filters.id && <input type="hidden" name="id" value={filters.id} />}
          <Button type="submit" size="sm" variant="secondary">
            Show
          </Button>
        </form>
        <p className="text-muted type-small" role="status">
          {total} change{total === 1 ? '' : 's'}
        </p>
        {rows.length ? (
          <TableWrap label="Activity">
            <table className={tableClasses.table}>
              <thead className={tableClasses.head}>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>What</th>
                  <th>Changes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const name = (row.after as { name?: unknown } | null)?.name;
                  return (
                    <tr key={row.id} className={cn(tableClasses.row, 'align-top')}>
                      <td className="whitespace-nowrap">{formatDateTime(row.createdAt)}</td>
                      <td>
                        {row.user?.name ?? row.user?.email ?? 'Removed user'}
                        {row.user && (
                          <span className="block type-mono-label text-muted">
                            {row.user.role.toLowerCase()}
                          </span>
                        )}
                      </td>
                      <td>
                        {ACTION_LABEL[row.action] ?? row.action} {ENTITY_LABEL[row.entity] ?? row.entity}
                        {typeof name === 'string' && <span className="block text-muted">{name}</span>}
                        {row.entityId && (
                          <Link
                            href={hrefWith(base, {}, { id: row.entityId })}
                            className="block type-mono-label text-muted hover:text-fg"
                          >
                            Its history
                          </Link>
                        )}
                      </td>
                      <td className="min-w-64">
                        <Changes before={row.before} after={row.after} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableWrap>
        ) : (
          <Empty title="Nothing logged yet" text="Changes made in the admin appear here." />
        )}
        {total > ACTIVITY_PAGE && (
          <Pagination
            page={page}
            total={Math.ceil(total / ACTIVITY_PAGE)}
            hrefFor={(to) => hrefWith(base, params, { page: String(to) })}
          />
        )}
      </Panel>
    </>
  );
}
