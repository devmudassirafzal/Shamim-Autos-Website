import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { db } from './db';

type Limit = {
  /** Per visitor address. Generous, because mobile networks put many customers behind one address. */
  limit: number;
  /** Per `subject`, for example one account or one phone number. */
  subjectLimit?: number;
  windowSeconds: number;
};

/** Every limit in one place. Add an action here before using it. */
const LIMITS = {
  newsletter: { limit: 5, windowSeconds: 3600 },
  'review-vote': { limit: 30, windowSeconds: 3600 },
  search: { limit: 90, windowSeconds: 60 },
  quote: { limit: 120, windowSeconds: 60 },
  checkout: { limit: 40, subjectLimit: 8, windowSeconds: 3600 },
  proof: { limit: 40, subjectLimit: 8, windowSeconds: 3600 },
  track: { limit: 40, subjectLimit: 10, windowSeconds: 900 },
  login: { limit: 40, subjectLimit: 8, windowSeconds: 900 },
  register: { limit: 20, windowSeconds: 3600 },
  'password-reset': { limit: 20, subjectLimit: 3, windowSeconds: 3600 },
  account: { limit: 300, subjectLimit: 100, windowSeconds: 3600 },
  slots: { limit: 120, windowSeconds: 60 },
  'oil-finder': { limit: 60, windowSeconds: 60 },
  booking: { limit: 30, subjectLimit: 6, windowSeconds: 3600 },
  'booking-change': { limit: 60, subjectLimit: 10, windowSeconds: 3600 },
  'quote-request': { limit: 20, subjectLimit: 5, windowSeconds: 3600 },
  'admin-login': { limit: 30, subjectLimit: 6, windowSeconds: 900 },
  'admin-code': { limit: 30, subjectLimit: 6, windowSeconds: 900 },
  'admin-password': { limit: 30, subjectLimit: 6, windowSeconds: 900 },
} satisfies Record<string, Limit>;

const hash = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 32);

/**
 * Counts requests in Postgres, per visitor or per `subject` (for example the account being signed in to,
 * so guessing one password from many addresses is stopped too). Values are hashed: no IP addresses are stored.
 */
export async function allowRequest(action: keyof typeof LIMITS, subject?: string): Promise<boolean> {
  const { limit: visitorLimit, subjectLimit = visitorLimit, windowSeconds }: Limit = LIMITS[action];
  const limit = subject === undefined ? visitorLimit : subjectLimit;
  const who = subject ?? (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const key = `${action}:${subject === undefined ? 'ip' : 'id'}:${hash(who)}`;
  const windowMs = windowSeconds * 1000;
  const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);

  const { count } = await db().rateLimit.upsert({
    where: { key_windowStart: { key, windowStart } },
    create: { key, windowStart, expiresAt: new Date(windowStart.getTime() + windowMs) },
    update: { count: { increment: 1 } },
    select: { count: true },
  });
  // Now and then, clear out windows that are over, so the table stays small without a scheduled job.
  if (Math.random() < 0.01) await db().rateLimit.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  return count <= limit;
}

/**
 * Forgets the count for one subject, for example after a correct password, so a person who signs in often
 * is not locked out. Limits per visitor are left alone.
 */
export async function clearRequests(action: keyof typeof LIMITS, subject: string) {
  await db().rateLimit.deleteMany({ where: { key: `${action}:id:${hash(subject)}` } });
}
