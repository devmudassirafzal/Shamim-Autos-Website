'use server';

import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { db } from '@/server/db';
import { allowRequest } from '@/server/rate-limit';

const VISITOR_COOKIE = 'sa-visitor';

type Result = { ok: true; helpful: number } | { ok: false; message: string };

/** One "helpful" vote per browser per review. */
export async function voteHelpful(reviewId: unknown): Promise<Result> {
  const parsed = z.cuid().safeParse(reviewId);
  if (!parsed.success) return { ok: false, message: 'That review was not found.' };
  try {
    if (!(await allowRequest('review-vote')))
      return { ok: false, message: 'Too many votes. Please try again later.' };
    const review = await db().review.findFirst({
      where: { id: parsed.data, status: 'APPROVED' },
      select: { id: true },
    });
    if (!review) return { ok: false, message: 'That review was not found.' };

    const jar = await cookies();
    let visitorId = jar.get(VISITOR_COOKIE)?.value;
    if (!visitorId || !z.uuid().safeParse(visitorId).success) {
      visitorId = randomUUID();
      jar.set(VISITOR_COOKIE, visitorId, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        maxAge: 60 * 60 * 24 * 400,
        path: '/',
      });
    }
    await db().reviewVote.upsert({
      where: { reviewId_visitorId: { reviewId: review.id, visitorId } },
      create: { reviewId: review.id, visitorId },
      update: {},
    });
    const helpful = await db().reviewVote.count({ where: { reviewId: review.id } });
    return { ok: true, helpful };
  } catch (error) {
    console.error('Review vote failed', error);
    return { ok: false, message: "We couldn't save your vote. Please try again." };
  }
}
