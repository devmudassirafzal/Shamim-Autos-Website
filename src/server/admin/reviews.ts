import 'server-only';
import type { ReviewStatus } from '@/generated/prisma/enums';
import type { Prisma } from '@/generated/prisma/client';
import { db } from '../db';
import { logActivity } from './activity';
import { PAGE_SIZE } from './lists';

export const REVIEW_TABS = ['PENDING', 'APPROVED', 'HIDDEN', 'REJECTED'] as const;
export const REVIEW_TAB_LABEL: Record<ReviewStatus, string> = {
  PENDING: 'Waiting',
  APPROVED: 'On the shop',
  HIDDEN: 'Hidden',
  REJECTED: 'Rejected',
};

export async function listReviews(params: Record<string, string | string[] | undefined>) {
  const one = (key: string) => (typeof params[key] === 'string' ? (params[key] as string) : '');
  const status = (REVIEW_TABS as readonly string[]).includes(one('status'))
    ? (one('status') as ReviewStatus)
    : 'PENDING';
  const q = one('q').trim().slice(0, 80);
  const page = Math.max(1, Math.min(1000, Number(one('page')) || 1));
  const where: Prisma.ReviewWhereInput = {
    status,
    ...(q && {
      OR: [
        { product: { name: { contains: q, mode: 'insensitive' } } },
        { customer: { name: { contains: q, mode: 'insensitive' } } },
        { body: { contains: q, mode: 'insensitive' } },
      ],
    }),
  };
  const [rows, total, counts] = await Promise.all([
    db().review.findMany({
      where,
      orderBy: { createdAt: status === 'PENDING' ? 'asc' : 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        rating: true,
        title: true,
        body: true,
        status: true,
        reply: true,
        createdAt: true,
        orderItemId: true,
        product: { select: { id: true, name: true, slug: true } },
        customer: { select: { name: true, phone: true } },
        images: { orderBy: { sortOrder: 'asc' }, select: { url: true, alt: true } },
      },
    }),
    db().review.count({ where }),
    db().review.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page,
    status,
    q,
    counts: Object.fromEntries(counts.map((row) => [row.status, row._count._all])) as Partial<
      Record<ReviewStatus, number>
    >,
  };
}
export type ReviewRow = Awaited<ReturnType<typeof listReviews>>['rows'][number];

const ACTION_FOR: Record<ReviewStatus, string> = {
  APPROVED: 'approve',
  HIDDEN: 'hide',
  REJECTED: 'reject',
  PENDING: 'update',
};

export async function setReviewStatus(ids: string[], status: ReviewStatus, userId: string) {
  return db().$transaction(async (tx) => {
    const rows = await tx.review.findMany({
      where: { id: { in: ids } },
      select: { id: true, status: true, product: { select: { name: true } } },
    });
    const changed = rows.filter((row) => row.status !== status);
    if (!changed.length) return 0;
    await tx.review.updateMany({ where: { id: { in: changed.map((row) => row.id) } }, data: { status } });
    for (const row of changed)
      await logActivity(
        {
          userId,
          action: ACTION_FOR[status],
          entity: 'review',
          entityId: row.id,
          before: { status: row.status },
          after: { status },
          details: { name: row.product.name },
        },
        tx,
      );
    return changed.length;
  });
}

export async function replyToReview(id: string, reply: string | null, userId: string) {
  const review = await db().review.findUnique({
    where: { id },
    select: { reply: true, product: { select: { name: true } } },
  });
  if (!review) return false;
  await db().review.update({ where: { id }, data: { reply, repliedAt: reply ? new Date() : null } });
  await logActivity({
    userId,
    action: 'reply',
    entity: 'review',
    entityId: id,
    before: { reply: review.reply },
    after: { reply },
    details: { name: review.product.name },
  });
  return true;
}
