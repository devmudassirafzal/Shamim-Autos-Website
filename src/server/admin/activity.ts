import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { changedFields } from '@/lib/activity';
import { db } from '../db';
import type { Tx } from '../orders';

// Every create, update and delete in the admin is written here, with who did it and what changed.

type Entry = {
  userId: string;
  action: string;
  entity: string;
  entityId?: string | null;
  /** For updates: the record before and after. Only changed fields are kept. */
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  /** Anything else worth keeping, such as how many rows a bulk action changed. */
  details?: Record<string, unknown>;
};

const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

export async function logActivity(entry: Entry, tx: Tx = db()) {
  let before: Record<string, unknown> | undefined = entry.before;
  let after: Record<string, unknown> | undefined =
    entry.after || entry.details ? { ...entry.after, ...entry.details } : undefined;
  if (entry.before && entry.after) {
    const changes = changedFields(entry.before, entry.after);
    // An update that changed nothing is not worth a line.
    if (!changes && !entry.details) return;
    before = changes?.before;
    after = { ...changes?.after, ...entry.details };
  }
  await tx.activityLog.create({
    data: {
      userId: entry.userId,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId ?? null,
      before: before ? json(before) : undefined,
      after: after ? json(after) : undefined,
    },
  });
}

export const ACTIVITY_PAGE = 30;

export async function listActivity(params: Record<string, string | string[] | undefined>) {
  const one = (key: string) => (typeof params[key] === 'string' ? (params[key] as string).slice(0, 60) : '');
  const page = Math.max(1, Math.min(1000, Number(one('page')) || 1));
  const where: Prisma.ActivityLogWhereInput = {
    ...(one('entity') && { entity: one('entity') }),
    ...(one('user') && { userId: one('user') }),
    ...(one('id') && { entityId: one('id') }),
  };
  const [rows, total, people, entities] = await Promise.all([
    db().activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * ACTIVITY_PAGE,
      take: ACTIVITY_PAGE,
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        before: true,
        after: true,
        createdAt: true,
        user: { select: { name: true, email: true, role: true } },
      },
    }),
    db().activityLog.count({ where }),
    db().user.findMany({
      where: { role: { in: ['OWNER', 'MANAGER', 'STAFF'] } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true },
    }),
    db().activityLog.groupBy({ by: ['entity'], _count: { _all: true }, orderBy: { entity: 'asc' } }),
  ]);
  return {
    rows,
    total,
    page,
    people,
    entities: entities.map((row) => row.entity),
    filters: { entity: one('entity'), user: one('user'), id: one('id') },
  };
}
export type ActivityRow = Awaited<ReturnType<typeof listActivity>>['rows'][number];
